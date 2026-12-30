using CarScanner.Application.Abstraction.Billing;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.CancelImportJob;

public sealed class CancelImportJobCommandHandler(
    IVehicleImportJobRepository repository,
    IBillingService billing)
    : ICommandHandler<CancelImportJobCommand, Result>
{
    public async Task<Result> Handle(
        CancelImportJobCommand request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure(VehicleImportDomainErrors.NotFound(request.JobId));

        var cancelResult = job.Cancel(DateTime.UtcNow);
        if (cancelResult.IsFailure)
            return cancelResult;

        if (job.ReservationId is { } reservationId)
        {
            await billing.ReleaseReservationAsync(
                reservationId,
                "Import job cancelled by tenant",
                cancellationToken);
        }

        return Result.Success();
    }
}
