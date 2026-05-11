using CarScanner.Application.Abstraction.Tenant;
using CarScanner.Domain.Aggregates.VehicleImportAggregate;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CarScanner.Persistence.Repositories;

public sealed class VehicleImportJobRepository(
    ApplicationDbContext dbContext,
    ITenantProvider tenantProvider)
    : Repository<VehicleImportJob, Guid>(dbContext), IVehicleImportJobRepository
{
    private readonly ApplicationDbContext _dbContext = dbContext;
    private readonly ITenantProvider _tenantProvider = tenantProvider;

    public async Task<VehicleImportJob?> GetByIdWithItemsAsync(
        Guid jobId,
        CancellationToken cancellationToken = default)
    {
        return await DbSet
            .Include(j => j.Items)
            .FirstOrDefaultAsync(j => j.Id == jobId, cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleImportJob>> GetExtractingJobsAsync(
        int maxCount,
        CancellationToken cancellationToken = default)
    {
        return await DbSet
            .IgnoreQueryFilters()
            .Where(j => j.Status == VehicleImportJobStatus.Extracting && !j.IsDeleted)
            .OrderBy(j => j.CreatedOnUtc)
            .Take(maxCount)
            .Include(j => j.Items)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleImportJob>> ListForCurrentTenantAsync(
        int skip,
        int take,
        CancellationToken cancellationToken = default)
    {
        return await DbSet
            .OrderByDescending(j => j.CreatedOnUtc)
            .Skip(skip)
            .Take(take)
            .Include(j => j.Items)
            .ToListAsync(cancellationToken);
    }

    public Task<int> CountForCurrentTenantAsync(CancellationToken cancellationToken = default)
    {
        return DbSet.CountAsync(cancellationToken);
    }
}
