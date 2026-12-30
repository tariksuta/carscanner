namespace CarScanner.Application.Abstraction.VehicleImports.Http;

public sealed record FetchResult(
    bool IsSuccess,
    int StatusCode,
    string? Html,
    string? ContentType,
    bool IsLikelyJsRendered,
    string? ErrorReason);
