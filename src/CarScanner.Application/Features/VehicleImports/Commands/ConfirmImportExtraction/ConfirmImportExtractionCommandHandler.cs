using CarScanner.Application.Abstraction.Billing;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.ConfirmImportExtraction;

public sealed class ConfirmImportExtractionCommandHandler(
    IVehicleImportJobRepository repository,
    IBillingService billing)
    : ICommandHandler<ConfirmImportExtractionCommand, Result>
{
    private const string Feature = "ImportExtraction";
    private const string Model = "gpt-4o-mini";

    public async Task<Result> Handle(
        ConfirmImportExtractionCommand request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure(VehicleImportDomainErrors.NotFound(request.JobId));

        var estimate = job.EstimatedCost ?? 0m;
        if (estimate <= 0m)
            return Result.Failure(VehicleImportDomainErrors.InvalidEstimate);

        var reserveResult = await billing.ReserveAmountAsync(
            estimate, Model, Feature, request.JobId, cancellationToken);

        if (reserveResult.IsFailure)
            return Result.Failure(reserveResult.Error);

        var confirmResult = job.ConfirmExtraction(reserveResult.Value.ReservationId);
        if (confirmResult.IsFailure)
        {
            await billing.ReleaseReservationAsync(
                reserveResult.Value.ReservationId,
                "Job confirmation failed",
                cancellationToken);
            return confirmResult;
        }

        return Result.Success();
    }
}
