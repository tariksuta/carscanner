using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Domain.Aggregates.VehicleImportAggregate.Entities;

public sealed class VehicleImportItem : Entity<Guid>
{
    public Guid JobId { get; private set; }
    public string SourceUrl { get; private set; } = null!;
    public VehicleImportItemStatus Status { get; private set; }
    public string? RawExtractedJson { get; private set; }
    public string? EditedJson { get; private set; }
    public Guid? CreatedVehicleId { get; private set; }
    public decimal? ItemCost { get; private set; }
    public string? FailureReason { get; private set; }
    public int ExtractionAttempts { get; private set; }
    public DateTime? ExtractedAtUtc { get; private set; }
    public DateTime? CommittedAtUtc { get; private set; }

    private VehicleImportItem() { }

    private VehicleImportItem(Guid jobId, string sourceUrl)
        : base(Guid.NewGuid())
    {
        JobId = jobId;
        SourceUrl = sourceUrl;
        Status = VehicleImportItemStatus.Discovered;
        ExtractionAttempts = 0;
    }

    internal static VehicleImportItem Create(Guid jobId, string sourceUrl)
    {
        return new VehicleImportItem(jobId, sourceUrl);
    }

    internal bool IsTerminal =>
        Status is VehicleImportItemStatus.Committed
              or VehicleImportItemStatus.Rejected
              or VehicleImportItemStatus.Failed;

    internal bool IsAwaitingExtraction =>
        Status == VehicleImportItemStatus.Discovered;

    internal bool IsReviewable =>
        Status is VehicleImportItemStatus.Extracted or VehicleImportItemStatus.Edited;

    internal void ApplyExtraction(string json, decimal cost, DateTime nowUtc)
    {
        RawExtractedJson = json;
        ItemCost = cost;
        ExtractedAtUtc = nowUtc;
        Status = VehicleImportItemStatus.Extracted;
    }

    internal void ApplyEdit(string editedJson)
    {
        EditedJson = editedJson;
        Status = VehicleImportItemStatus.Edited;
    }

    internal void Reject()
    {
        Status = VehicleImportItemStatus.Rejected;
    }

    internal void MarkCommitted(Guid vehicleId, DateTime nowUtc)
    {
        CreatedVehicleId = vehicleId;
        CommittedAtUtc = nowUtc;
        Status = VehicleImportItemStatus.Committed;
    }

    internal void MarkFailed(string reason)
    {
        FailureReason = reason;
        Status = VehicleImportItemStatus.Failed;
    }

    internal void IncrementExtractionAttempts()
    {
        ExtractionAttempts++;
    }

    public string EffectiveJson => EditedJson ?? RawExtractedJson ?? string.Empty;
}
