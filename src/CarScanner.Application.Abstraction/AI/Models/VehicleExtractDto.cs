namespace CarScanner.Application.Abstraction.AI.Models;

public sealed record VehicleExtractDto(
    string? Brand,
    string? Model,
    int? Year,
    string? LicensePlate,
    string? Vin,
    string? Color,
    int? CurrentMileage,
    string? Fuel,
    string? Gear,
    int? PowerKw,
    int? Seats,
    IReadOnlyList<string> ImageUrls);
