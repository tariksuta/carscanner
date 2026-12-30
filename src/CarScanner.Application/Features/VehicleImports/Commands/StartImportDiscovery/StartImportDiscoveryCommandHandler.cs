using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Abstraction.Tenant;
using CarScanner.Application.Abstraction.VehicleImports.Html;
using CarScanner.Application.Abstraction.VehicleImports.Http;
using CarScanner.Domain.Aggregates.VehicleImportAggregate;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Errors;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;
using Microsoft.Extensions.Logging;

namespace CarScanner.Application.Features.VehicleImports.Commands.StartImportDiscovery;

public sealed class StartImportDiscoveryCommandHandler(
    IHtmlFetcher htmlFetcher,
    IHtmlSanitizer htmlSanitizer,
    IVehicleListingCrawlPlanner planner,
    IVehicleImportJobRepository repository,
    ITenantProvider tenantProvider,
    ILogger<StartImportDiscoveryCommandHandler> logger)
    : ICommandHandler<StartImportDiscoveryCommand, Result<StartImportDiscoveryResult>>
{
    private const decimal HeuristicCostPerVehicleUsd = 0.05m;
    private const double MinPlannerConfidence = 0.35;

    private static readonly DomainError JsRenderedSiteNotSupported =
        new("VehicleImport.JsRenderedSiteNotSupported",
            "This page appears to require JavaScript to render its inventory. Static HTML import is not supported for this site.");

    private static readonly DomainError PlannerLowConfidence =
        new("VehicleImport.PlannerLowConfidence",
            "Could not reliably detect vehicle listings on this page. Please check the URL and try again.");

    private static readonly DomainError FetchFailed =
        new("VehicleImport.FetchFailed", "The source URL could not be fetched.");

    public async Task<Result<StartImportDiscoveryResult>> Handle(
        StartImportDiscoveryCommand request,
        CancellationToken cancellationToken)
    {
        var tenantId = tenantProvider.TenantId;
        if (tenantId == Guid.Empty)
            return Result.Failure<StartImportDiscoveryResult>(VehicleImportDomainErrors.InvalidTenant);

        if (string.IsNullOrWhiteSpace(request.SourceUrl)
            || !Uri.TryCreate(request.SourceUrl, UriKind.Absolute, out var sourceUri))
            return Result.Failure<StartImportDiscoveryResult>(VehicleImportDomainErrors.InvalidSourceUrl);

        var fetch = await htmlFetcher.FetchAsync(sourceUri, cancellationToken);
        if (!fetch.IsSuccess || string.IsNullOrWhiteSpace(fetch.Html))
        {
            logger.LogWarning(
                "Import discovery fetch failed for {Url}: status={Status} reason={Reason}",
                request.SourceUrl, fetch.StatusCode, fetch.ErrorReason);
            return Result.Failure<StartImportDiscoveryResult>(FetchFailed);
        }

        if (fetch.IsLikelyJsRendered)
            return Result.Failure<StartImportDiscoveryResult>(JsRenderedSiteNotSupported);

        var sanitized = htmlSanitizer.Sanitize(fetch.Html, sourceUri);

        var planOutcome = await planner.PlanAsync(
            new CrawlPlanRequest(request.SourceUrl, sanitized),
            cancellationToken);

        var plan = planOutcome.Plan;
        var detailUrls = ResolveDetailUrls(plan, sourceUri);

        if (plan.PageType == CrawlPlanPageType.Unknown || plan.Confidence < MinPlannerConfidence)
            return Result.Failure<StartImportDiscoveryResult>(PlannerLowConfidence);

        if (detailUrls.Count == 0)
            return Result.Failure<StartImportDiscoveryResult>(VehicleImportDomainErrors.NoDetailUrls);

        var estimatedCost = HeuristicCostPerVehicleUsd * detailUrls.Count;

        var jobResult = VehicleImportJob.Create(tenantId, request.SourceUrl, estimatedCost, detailUrls);
        if (jobResult.IsFailure)
            return Result.Failure<StartImportDiscoveryResult>(jobResult.Error);

        var job = jobResult.Value;
        job.TenantId = tenantId;
        repository.Add(job);

        return new StartImportDiscoveryResult(
            job.Id,
            plan.PageType.ToString(),
            job.Items.Count,
            estimatedCost);
    }

    private static IReadOnlyCollection<string> ResolveDetailUrls(CrawlPlan plan, Uri sourceUri)
    {
        if (plan.PageType == CrawlPlanPageType.Detail)
            return [sourceUri.ToString()];

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var result = new List<string>();
        foreach (var raw in plan.DetailUrls)
        {
            if (string.IsNullOrWhiteSpace(raw))
                continue;

            var absolute = TryAbsolutize(raw, sourceUri);
            if (absolute is null) continue;

            if (seen.Add(absolute))
                result.Add(absolute);
        }
        return result;
    }

    private static string? TryAbsolutize(string raw, Uri baseUri)
    {
        if (Uri.TryCreate(raw, UriKind.Absolute, out var abs))
            return abs.ToString();

        if (Uri.TryCreate(baseUri, raw, out var rel))
            return rel.ToString();

        return null;
    }
}
