using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.ListImportItems;

public sealed class ListImportItemsQueryHandler(IVehicleImportJobRepository repository)
    : IQueryHandler<ListImportItemsQuery, Result<IReadOnlyList<ImportItemDto>>>
{
    public async Task<Result<IReadOnlyList<ImportItemDto>>> Handle(
        ListImportItemsQuery request,
        CancellationToken cancellationToken)
    {
        var job = await repository.GetByIdWithItemsAsync(request.JobId, cancellationToken);
        if (job is null)
            return Result.Failure<IReadOnlyList<ImportItemDto>>(
                VehicleImportDomainErrors.NotFound(request.JobId));

        var items = job.Items
            .Select(i => new ImportItemDto(
                i.Id,
                i.SourceUrl,
                i.Status.ToString(),
                string.IsNullOrEmpty(i.EffectiveJson) ? null : i.EffectiveJson,
                i.CreatedVehicleId,
                i.FailureReason,
                i.ExtractionAttempts,
                i.ExtractedAtUtc,
                i.CommittedAtUtc))
            .ToList();

        return Result.Success<IReadOnlyList<ImportItemDto>>(items);
    }
}
