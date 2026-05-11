using CarScanner.Application.Features.VehicleImports.Queries.GetImportJob;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.ListImportJobs;

public sealed class ListImportJobsQueryHandler(IVehicleImportJobRepository repository)
    : IQueryHandler<ListImportJobsQuery, Result<PagedResult<ImportJobDto>>>
{
    public async Task<Result<PagedResult<ImportJobDto>>> Handle(
        ListImportJobsQuery request,
        CancellationToken cancellationToken)
    {
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);
        var skip = (page - 1) * pageSize;

        var jobs = await repository.ListForCurrentTenantAsync(skip, pageSize, cancellationToken);
        var total = await repository.CountForCurrentTenantAsync(cancellationToken);

        var items = jobs.Select(j => new ImportJobDto(
            j.Id,
            j.SourceUrl,
            j.Status.ToString(),
            j.EstimatedCost,
            j.EstimatedItemCount,
            j.FailureReason,
            j.CreatedOnUtc,
            j.CompletedAtUtc,
            j.Items.Count,
            j.Items.Count(i => i.Status == VehicleImportItemStatus.Extracted
                            || i.Status == VehicleImportItemStatus.Edited),
            j.Items.Count(i => i.Status == VehicleImportItemStatus.Committed),
            j.Items.Count(i => i.Status == VehicleImportItemStatus.Rejected),
            j.Items.Count(i => i.Status == VehicleImportItemStatus.Failed))).ToList();

        return new PagedResult<ImportJobDto>(items, page, pageSize, total);
    }
}
