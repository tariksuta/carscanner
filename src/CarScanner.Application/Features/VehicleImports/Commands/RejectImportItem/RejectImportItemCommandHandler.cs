using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.RejectImportItem;

public sealed class RejectImportItemCommandHandler(
    IVehicleImportJobRepository repository)
    : ICommandHandler<RejectImportItemCommand, Result>
{
    public async Task<Result> Handle(
        RejectImportItemCommand request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure(VehicleImportDomainErrors.NotFound(request.JobId));

        return job.RejectItem(request.ItemId);
    }
}
