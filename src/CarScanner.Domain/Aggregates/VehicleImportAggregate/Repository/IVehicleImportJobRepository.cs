using CarScanner.SharedKernel.Interfaces;

namespace CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;

public interface IVehicleImportJobRepository : IRepository<VehicleImportJob, Guid>
{
    Task<VehicleImportJob?> GetByIdWithItemsAsync(
        Guid jobId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VehicleImportJob>> GetExtractingJobsAsync(
        int maxCount,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VehicleImportJob>> ListForCurrentTenantAsync(
        int skip,
        int take,
        CancellationToken cancellationToken = default);

    Task<int> CountForCurrentTenantAsync(
        CancellationToken cancellationToken = default);
}
