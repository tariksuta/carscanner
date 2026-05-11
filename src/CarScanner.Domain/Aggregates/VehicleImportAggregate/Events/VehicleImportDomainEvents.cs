using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Domain.Aggregates.VehicleImportAggregate.Events;

public sealed record VehicleImportJobCreatedDomainEvent(
    Guid JobId,
    Guid TenantId,
    string SourceUrl,
    int EstimatedItemCount,
    decimal EstimatedCost) : DomainEvent;

public sealed record VehicleImportExtractionConfirmedDomainEvent(
    Guid JobId,
    Guid TenantId,
    Guid ReservationId,
    int ItemCount) : DomainEvent;

public sealed record VehicleImportItemExtractedDomainEvent(
    Guid JobId,
    Guid TenantId,
    Guid ItemId,
    int CompletedCount,
    int TotalCount) : DomainEvent;

public sealed record VehicleImportReadyForReviewDomainEvent(
    Guid JobId,
    Guid TenantId,
    int ExtractedCount,
    int FailedCount) : DomainEvent;

public sealed record VehicleImportCompletedDomainEvent(
    Guid JobId,
    Guid TenantId,
    VehicleImportJobStatus FinalStatus,
    int CommittedCount,
    int RejectedCount) : DomainEvent;

public sealed record VehicleImportFailedDomainEvent(
    Guid JobId,
    Guid TenantId,
    string Reason) : DomainEvent;

public sealed record VehicleImportCancelledDomainEvent(
    Guid JobId,
    Guid TenantId) : DomainEvent;
