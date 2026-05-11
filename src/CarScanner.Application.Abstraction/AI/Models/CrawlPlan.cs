namespace CarScanner.Application.Abstraction.AI.Models;

public enum CrawlPlanPageType
{
    Unknown = 0,
    List = 1,
    Detail = 2
}

public sealed record CrawlPlan(
    CrawlPlanPageType PageType,
    IReadOnlyList<string> DetailUrls,
    IReadOnlyList<string> PaginationUrls,
    double Confidence,
    string Notes);
