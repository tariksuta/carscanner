using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.GetImportJob;

public sealed record GetImportJobQuery(Guid JobId) : IQuery<Result<ImportJobDto>>;

public sealed record ImportJobDto(
    Guid Id,
    string SourceUrl,
    string Status,
    decimal? EstimatedCost,
    int? EstimatedItemCount,
    string? FailureReason,
    DateTime CreatedAtUtc,
    DateTime? CompletedAtUtc,
    int TotalItems,
    int ExtractedItems,
    int CommittedItems,
    int RejectedItems,
    int FailedItems);
