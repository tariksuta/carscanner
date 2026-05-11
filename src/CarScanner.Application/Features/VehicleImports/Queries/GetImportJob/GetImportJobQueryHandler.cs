using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.GetImportJob;

public sealed class GetImportJobQueryHandler(IVehicleImportJobRepository repository)
    : IQueryHandler<GetImportJobQuery, Result<ImportJobDto>>
{
    public async Task<Result<ImportJobDto>> Handle(
        GetImportJobQuery request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure<ImportJobDto>(VehicleImportDomainErrors.NotFound(request.JobId));

        var dto = new ImportJobDto(
            job.Id,
            job.SourceUrl,
            job.Status.ToString(),
            job.EstimatedCost,
            job.EstimatedItemCount,
            job.FailureReason,
            job.CreatedOnUtc,
            job.CompletedAtUtc,
            job.Items.Count,
            job.Items.Count(i => i.Status == VehicleImportItemStatus.Extracted
                              || i.Status == VehicleImportItemStatus.Edited),
            job.Items.Count(i => i.Status == VehicleImportItemStatus.Committed),
            job.Items.Count(i => i.Status == VehicleImportItemStatus.Rejected),
            job.Items.Count(i => i.Status == VehicleImportItemStatus.Failed));

        return dto;
    }
}
