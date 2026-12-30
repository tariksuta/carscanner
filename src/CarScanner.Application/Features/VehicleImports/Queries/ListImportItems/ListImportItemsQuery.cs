using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.ListImportItems;

public sealed record ListImportItemsQuery(Guid JobId) : IQuery<Result<IReadOnlyList<ImportItemDto>>>;

public sealed record ImportItemDto(
    Guid Id,
    string SourceUrl,
    string Status,
    string? EffectiveJson,
    Guid? CreatedVehicleId,
    string? FailureReason,
    int ExtractionAttempts,
    DateTime? ExtractedAtUtc,
    DateTime? CommittedAtUtc);
