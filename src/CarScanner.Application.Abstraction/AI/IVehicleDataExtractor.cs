using CarScanner.Application.Abstraction.AI.Models;

namespace CarScanner.Application.Abstraction.AI;

public interface IVehicleDataExtractor
{
    Task<VehicleExtractionOutcome> ExtractAsync(
        VehicleExtractionRequest request,
        CancellationToken cancellationToken = default);
}
