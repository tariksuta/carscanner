using System.Text.Json;
using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Abstraction.VehicleImports;
using CarScanner.Domain.Aggregates.VehicleAggregate;
using CarScanner.Domain.Aggregates.VehicleAggregate.Repository;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Entities;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;
using Microsoft.Extensions.Logging;

namespace CarScanner.Application.Features.VehicleImports.Commands.CommitImport;

public sealed class CommitImportCommandHandler(
    IVehicleImportJobRepository jobRepository,
    IVehicleRepository vehicleRepository,
    IVehicleImageProvisioner imageProvisioner,
    ILogger<CommitImportCommandHandler> logger)
    : ICommandHandler<CommitImportCommand, Result<CommitImportResult>>
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    public async Task<Result<CommitImportResult>> Handle(
        CommitImportCommand request,
        CancellationToken cancellationToken)
    {
        var job = await jobRepository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure<CommitImportResult>(VehicleImportDomainErrors.NotFound(request.JobId));

        if (request.SelectedItemIds.Count == 0)
            return Result.Failure<CommitImportResult>(
                new DomainError("VehicleImport.NoItemsSelected", "At least one item must be selected for commit."));

        var nowUtc = DateTime.UtcNow;
        var selectedSet = request.SelectedItemIds.ToHashSet();
        var committedCount = 0;
        var failedCount = 0;

        foreach (var item in job.Items)
        {
            if (!selectedSet.Contains(item.Id))
                continue;

            if (item.Status is not VehicleImportItemStatus.Extracted
                              and not VehicleImportItemStatus.Edited)
            {
                logger.LogInformation(
                    "Skipping item {ItemId} during commit: status={Status}",
                    item.Id, item.Status);
                continue;
            }

            var dto = TryDeserialize(item);
            if (dto is null)
            {
                logger.LogWarning(
                    "Item {ItemId} has unparseable extraction payload; marking failed",
                    item.Id);
                failedCount++;
                continue;
            }

            var vehicleResult = TryCreateVehicle(dto, job.TenantId);
            if (vehicleResult.IsFailure)
            {
                logger.LogWarning(
                    "Item {ItemId} failed to materialize as Vehicle: {Code} - {Message}",
                    item.Id, vehicleResult.Error.Code, vehicleResult.Error.Message);
                failedCount++;
                continue;
            }

            var vehicle = vehicleResult.Value;

            await AttachImagesAsync(vehicle, dto.ImageUrls, cancellationToken);

            vehicleRepository.Add(vehicle);

            var markResult = job.MarkItemCommitted(item.Id, vehicle.Id, nowUtc);
            if (markResult.IsFailure)
            {
                logger.LogWarning(
                    "Failed to mark item {ItemId} as committed: {Error}",
                    item.Id, markResult.Error.Message);
                failedCount++;
                continue;
            }

            committedCount++;
        }

        var finalize = job.FinalizeCommit(nowUtc);
        if (finalize.IsFailure)
            return Result.Failure<CommitImportResult>(finalize.Error);

        var rejectedCount = job.Items.Count(i =>
            i.Status is VehicleImportItemStatus.Rejected or VehicleImportItemStatus.Failed);

        return new CommitImportResult(
            committedCount,
            failedCount,
            rejectedCount,
            job.Status.ToString());
    }

    private static VehicleExtractDto? TryDeserialize(VehicleImportItem item)
    {
        var json = item.EffectiveJson;
        if (string.IsNullOrWhiteSpace(json))
            return null;

        try
        {
            return JsonSerializer.Deserialize<VehicleExtractDto>(json, JsonOptions);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static Result<Vehicle> TryCreateVehicle(VehicleExtractDto dto, Guid tenantId)
    {
        if (string.IsNullOrWhiteSpace(dto.Brand)) return Failure("Brand missing");
        if (string.IsNullOrWhiteSpace(dto.Model)) return Failure("Model missing");
        if (!dto.Year.HasValue) return Failure("Year missing");
        if (string.IsNullOrWhiteSpace(dto.LicensePlate)) return Failure("License plate missing");
        if (string.IsNullOrWhiteSpace(dto.Vin)) return Failure("VIN missing");
        if (!dto.Seats.HasValue) return Failure("Seats missing");

        var fuel = ParseFuel(dto.Fuel);
        if (fuel is null) return Failure($"Unknown fuel type '{dto.Fuel}'");

        var gear = ParseGear(dto.Gear);
        if (gear is null) return Failure($"Unknown gear type '{dto.Gear}'");

        var result = Vehicle.Create(
            dto.Brand!,
            dto.Model!,
            dto.Year!.Value,
            dto.LicensePlate!,
            dto.Vin!,
            dto.Color ?? string.Empty,
            dto.CurrentMileage ?? 0,
            fuel.Value,
            gear.Value,
            dto.PowerKw,
            dto.Seats!.Value,
            registrationExpiry: null,
            insuranceExpiry: null);

        if (result.IsSuccess)
            result.Value.TenantId = tenantId;

        return result;

        static Result<Vehicle> Failure(string message) =>
            Result.Failure<Vehicle>(new DomainError("VehicleImport.InvalidExtractedVehicle", message));
    }

    private async Task AttachImagesAsync(
        Vehicle vehicle,
        IReadOnlyList<string> imageUrls,
        CancellationToken cancellationToken)
    {
        var isFirst = true;
        foreach (var raw in imageUrls)
        {
            if (string.IsNullOrWhiteSpace(raw)) continue;
            if (!Uri.TryCreate(raw, UriKind.Absolute, out var sourceUri)) continue;

            try
            {
                var blobUrl = await imageProvisioner.ProvisionAsync(vehicle.Id, sourceUri, cancellationToken);
                if (string.IsNullOrWhiteSpace(blobUrl))
                    continue;

                var addResult = vehicle.AddImage(blobUrl, isFirst);
                if (addResult.IsFailure)
                {
                    logger.LogWarning(
                        "Vehicle.AddImage rejected url for {VehicleId}: {Error}",
                        vehicle.Id, addResult.Error.Message);
                    continue;
                }

                isFirst = false;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex,
                    "Image provisioning threw for vehicle {VehicleId} url {Url}",
                    vehicle.Id, raw);
            }
        }
    }

    private static FuelType? ParseFuel(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return Enum.TryParse<FuelType>(raw.Trim(), ignoreCase: true, out var v) ? v : null;
    }

    private static GearType? ParseGear(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return Enum.TryParse<GearType>(raw.Trim(), ignoreCase: true, out var v) ? v : null;
    }
}
