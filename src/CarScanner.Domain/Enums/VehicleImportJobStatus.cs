namespace CarScanner.Domain.Enums;

public enum VehicleImportJobStatus
{
    AwaitingConfirmation = 0,
    Extracting = 1,
    ReadyForReview = 2,
    PartiallyCommitted = 3,
    Committed = 4,
    Failed = 5,
    Cancelled = 6
}
