using System.Text.Json;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.UpdateImportItem;

public sealed class UpdateImportItemCommandHandler(
    IVehicleImportJobRepository repository)
    : ICommandHandler<UpdateImportItemCommand, Result>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result> Handle(
        UpdateImportItemCommand request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure(VehicleImportDomainErrors.NotFound(request.JobId));

        var payloadJson = JsonSerializer.Serialize(request.Payload, JsonOptions);
        return job.ApplyItemEdit(request.ItemId, payloadJson);
    }
}
