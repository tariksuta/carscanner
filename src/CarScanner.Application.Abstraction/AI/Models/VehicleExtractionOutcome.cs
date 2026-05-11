namespace CarScanner.Application.Abstraction.AI.Models;

public sealed record VehicleExtractionOutcome(
    VehicleExtractDto? Vehicle,
    TokenUsage? Usage,
    string? Error);
