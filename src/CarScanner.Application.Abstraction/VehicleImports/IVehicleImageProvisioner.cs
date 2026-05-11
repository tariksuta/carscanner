namespace CarScanner.Application.Abstraction.VehicleImports;

public interface IVehicleImageProvisioner
{
    Task<string?> ProvisionAsync(
        Guid vehicleId,
        Uri sourceImageUrl,
        CancellationToken cancellationToken = default);
}
