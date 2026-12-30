using CarScanner.Domain.Aggregates.VehicleImportAggregate.Entities;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Events;
using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.Interfaces;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Domain.Aggregates.VehicleImportAggregate;

public sealed class VehicleImportJob : AggregateRoot, ITenantEntity
{
    public const int MaxSourceUrlLength = 2048;
    public const int MaxFailureReasonLength = 1024;

    private readonly List<VehicleImportItem> _items = [];

    public Guid TenantId { get; set; }
    public string SourceUrl { get; private set; } = null!;
    public VehicleImportJobStatus Status { get; private set; }
    public decimal? EstimatedCost { get; private set; }
    public int? EstimatedItemCount { get; private set; }
    public Guid? ReservationId { get; private set; }
    public string? FailureReason { get; private set; }
    public DateTime? CompletedAtUtc { get; private set; }

    public IReadOnlyCollection<VehicleImportItem> Items => _items.AsReadOnly();

    private VehicleImportJob() { }

    private VehicleImportJob(
        Guid tenantId,
        string sourceUrl,
        int estimatedItemCount,
        decimal estimatedCost) : base()
    {
        TenantId = tenantId;
        SourceUrl = sourceUrl;
        EstimatedItemCount = estimatedItemCount;
        EstimatedCost = estimatedCost;
        Status = VehicleImportJobStatus.AwaitingConfirmation;
    }

    public static Result<VehicleImportJob> Create(
        Guid tenantId,
        string sourceUrl,
        decimal estimatedCost,
        IReadOnlyCollection<string> detailUrls)
    {
        if (tenantId == Guid.Empty)
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.InvalidTenant);

        if (string.IsNullOrWhiteSpace(sourceUrl) || sourceUrl.Length > MaxSourceUrlLength)
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.InvalidSourceUrl);

        if (!Uri.TryCreate(sourceUrl, UriKind.Absolute, out _))
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.InvalidSourceUrl);

        if (estimatedCost < 0)
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.InvalidEstimate);

        if (detailUrls is null || detailUrls.Count == 0)
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.NoDetailUrls);

        var job = new VehicleImportJob(tenantId, sourceUrl, detailUrls.Count, estimatedCost);

        foreach (var url in detailUrls)
        {
            if (string.IsNullOrWhiteSpace(url))
                continue;

            job._items.Add(VehicleImportItem.Create(job.Id, url));
        }

        if (job._items.Count == 0)
            return Result.Failure<VehicleImportJob>(VehicleImportDomainErrors.NoDetailUrls);

        job.RaiseDomainEvent(new VehicleImportJobCreatedDomainEvent(
            job.Id,
            tenantId,
            sourceUrl,
            job._items.Count,
            estimatedCost));

        return job;
    }

    public Result ConfirmExtraction(Guid reservationId)
    {
        if (Status != VehicleImportJobStatus.AwaitingConfirmation)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        Status = VehicleImportJobStatus.Extracting;
        ReservationId = reservationId;

        RaiseDomainEvent(new VehicleImportExtractionConfirmedDomainEvent(
            Id,
            TenantId,
            reservationId,
            _items.Count));

        return Result.Success();
    }

    public Result ApplyItemExtraction(Guid itemId, string json, decimal cost, DateTime nowUtc)
    {
        if (Status != VehicleImportJobStatus.Extracting)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        if (string.IsNullOrWhiteSpace(json))
            return Result.Failure(VehicleImportDomainErrors.InvalidExtractionPayload);

        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        if (item.IsTerminal)
            return Result.Failure(VehicleImportDomainErrors.ItemAlreadyTerminal);

        item.ApplyExtraction(json, cost, nowUtc);

        var completed = _items.Count(i => i.Status != VehicleImportItemStatus.Discovered);
        RaiseDomainEvent(new VehicleImportItemExtractedDomainEvent(
            Id,
            TenantId,
            itemId,
            completed,
            _items.Count));

        return Result.Success();
    }

    public Result MarkItemFailed(Guid itemId, string reason)
    {
        if (Status != VehicleImportJobStatus.Extracting)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        if (item.IsTerminal)
            return Result.Failure(VehicleImportDomainErrors.ItemAlreadyTerminal);

        item.MarkFailed(Truncate(reason, MaxFailureReasonLength));
        return Result.Success();
    }

    public Result IncrementItemExtractionAttempts(Guid itemId)
    {
        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        item.IncrementExtractionAttempts();
        return Result.Success();
    }

    public Result MarkReadyForReview()
    {
        if (Status != VehicleImportJobStatus.Extracting)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        Status = VehicleImportJobStatus.ReadyForReview;

        var extracted = _items.Count(i => i.Status == VehicleImportItemStatus.Extracted);
        var failed = _items.Count(i => i.Status == VehicleImportItemStatus.Failed);

        RaiseDomainEvent(new VehicleImportReadyForReviewDomainEvent(
            Id,
            TenantId,
            extracted,
            failed));

        return Result.Success();
    }

    public Result MarkExtractionFailed(string reason)
    {
        if (Status != VehicleImportJobStatus.Extracting)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        Status = VehicleImportJobStatus.Failed;
        FailureReason = Truncate(reason, MaxFailureReasonLength);
        CompletedAtUtc = DateTime.UtcNow;

        RaiseDomainEvent(new VehicleImportFailedDomainEvent(Id, TenantId, FailureReason));
        return Result.Success();
    }

    public Result ApplyItemEdit(Guid itemId, string editedJson)
    {
        if (!IsReviewPhase())
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        if (string.IsNullOrWhiteSpace(editedJson))
            return Result.Failure(VehicleImportDomainErrors.InvalidExtractionPayload);

        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        if (!item.IsReviewable)
            return Result.Failure(VehicleImportDomainErrors.ItemNotInExtractedState);

        item.ApplyEdit(editedJson);
        return Result.Success();
    }

    public Result RejectItem(Guid itemId)
    {
        if (!IsReviewPhase())
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        if (!item.IsReviewable)
            return Result.Failure(VehicleImportDomainErrors.ItemNotInExtractedState);

        item.Reject();
        return Result.Success();
    }

    public Result MarkItemCommitted(Guid itemId, Guid vehicleId, DateTime nowUtc)
    {
        if (!IsReviewPhase())
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        var item = _items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
            return Result.Failure(VehicleImportDomainErrors.ItemNotFound(itemId));

        if (!item.IsReviewable)
            return Result.Failure(VehicleImportDomainErrors.ItemNotInExtractedState);

        item.MarkCommitted(vehicleId, nowUtc);
        return Result.Success();
    }

    public Result FinalizeCommit(DateTime nowUtc)
    {
        if (!IsReviewPhase())
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        var committed = _items.Count(i => i.Status == VehicleImportItemStatus.Committed);
        var rejected = _items.Count(i =>
            i.Status is VehicleImportItemStatus.Rejected or VehicleImportItemStatus.Failed);
        var pendingReviewable = _items.Count(i => i.IsReviewable);

        // If there are still items the tenant can edit/commit, do not advance state —
        // stay in the current review phase so the wizard can retry.
        if (pendingReviewable > 0 && committed == 0)
            return Result.Success();

        if (pendingReviewable > 0)
            Status = VehicleImportJobStatus.PartiallyCommitted;
        else if (committed == 0)
            Status = VehicleImportJobStatus.Cancelled;
        else if (rejected > 0)
            Status = VehicleImportJobStatus.PartiallyCommitted;
        else
            Status = VehicleImportJobStatus.Committed;

        if (Status is VehicleImportJobStatus.Committed
                   or VehicleImportJobStatus.Cancelled)
        {
            CompletedAtUtc = nowUtc;
        }

        RaiseDomainEvent(new VehicleImportCompletedDomainEvent(
            Id,
            TenantId,
            Status,
            committed,
            rejected));

        return Result.Success();
    }

    private bool IsReviewPhase() =>
        Status is VehicleImportJobStatus.ReadyForReview
                or VehicleImportJobStatus.PartiallyCommitted;

    public Result Cancel(DateTime nowUtc)
    {
        if (Status is VehicleImportJobStatus.Committed
                    or VehicleImportJobStatus.PartiallyCommitted
                    or VehicleImportJobStatus.Failed
                    or VehicleImportJobStatus.Cancelled)
            return Result.Failure(VehicleImportDomainErrors.InvalidStateTransition);

        Status = VehicleImportJobStatus.Cancelled;
        CompletedAtUtc = nowUtc;

        RaiseDomainEvent(new VehicleImportCancelledDomainEvent(Id, TenantId));
        return Result.Success();
    }

    public bool IsExtractionComplete()
    {
        return _items.All(i =>
            i.Status != VehicleImportItemStatus.Discovered);
    }

    private static string Truncate(string value, int maxLength)
    {
        if (string.IsNullOrEmpty(value))
            return string.Empty;
        return value.Length <= maxLength ? value : value[..maxLength];
    }
}
