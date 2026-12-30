namespace CarScanner.Application.Abstraction.AI.Models;

public sealed record VehicleExtractionRequest(
    string DetailUrl,
    string SanitizedHtml,
    IReadOnlyList<string> CandidateImageUrls);
