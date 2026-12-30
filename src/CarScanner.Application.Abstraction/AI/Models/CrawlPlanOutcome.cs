namespace CarScanner.Application.Abstraction.AI.Models;

public sealed record CrawlPlanOutcome(
    CrawlPlan Plan,
    TokenUsage? Usage);
