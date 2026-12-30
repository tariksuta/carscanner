namespace CarScanner.Application.Abstraction.AI.Models;

public sealed record CrawlPlanRequest(
    string SourceUrl,
    string SanitizedHtml);
