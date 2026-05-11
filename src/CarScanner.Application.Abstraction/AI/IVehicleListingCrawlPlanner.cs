using CarScanner.Application.Abstraction.AI.Models;

namespace CarScanner.Application.Abstraction.AI;

public interface IVehicleListingCrawlPlanner
{
    Task<CrawlPlanOutcome> PlanAsync(
        CrawlPlanRequest request,
        CancellationToken cancellationToken = default);
}
