using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Abstraction.Billing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.AI;

public sealed class BillingAwareVehicleListingCrawlPlanner(
    IVehicleListingCrawlPlanner inner,
    IBillingService billing,
    IConfiguration configuration,
    ILogger<BillingAwareVehicleListingCrawlPlanner> logger)
    : IVehicleListingCrawlPlanner
{
    private const string Feature = "ImportPlanning";
    private const decimal DefaultMaxCostUsd = 0.02m;

    public async Task<CrawlPlanOutcome> PlanAsync(
        CrawlPlanRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!IsEnforcementEnabled())
            return await inner.PlanAsync(request, cancellationToken);

        var model = configuration["OpenAI:Import:PlannerModel"]
            ?? configuration["OpenAI:Model"]
            ?? "gpt-4o-mini";
        var maxCost = ParseDecimal(configuration["OpenAI:Import:PlannerMaxCostUsd"]) ?? DefaultMaxCostUsd;

        var reserve = await billing.ReserveAmountAsync(maxCost, model, Feature, relatedEntityId: null, cancellationToken);
        if (reserve.IsFailure)
        {
            logger.LogWarning(
                "Import planning blocked by billing: {Code} - {Message}",
                reserve.Error.Code, reserve.Error.Message);
            return new CrawlPlanOutcome(
                new CrawlPlan(CrawlPlanPageType.Unknown, [], [], 0.0, reserve.Error.Message),
                null);
        }

        var ticket = reserve.Value;
        CrawlPlanOutcome outcome;
        try
        {
            outcome = await inner.PlanAsync(request, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Planner threw; refunding reservation {ReservationId}", ticket.ReservationId);
            await SafeRefundAsync(ticket, ex.Message);
            throw;
        }

        try
        {
            if (outcome.Usage is not null)
                await billing.CommitAsync(ticket, outcome.Usage, fallbackContext: null, cancellationToken);
            else
                await billing.RefundAsync(ticket, "Planner returned no usage", cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex,
                "Billing reconciliation failed for planner reservation {ReservationId}",
                ticket.ReservationId);
        }

        return outcome;
    }

    private bool IsEnforcementEnabled() =>
        bool.TryParse(configuration["Billing:EnforcementEnabled"], out var enabled) && enabled;

    private static decimal? ParseDecimal(string? raw) =>
        decimal.TryParse(raw, System.Globalization.NumberStyles.Number,
            System.Globalization.CultureInfo.InvariantCulture, out var v) ? v : null;

    private async Task SafeRefundAsync(BillingTicket ticket, string? errorContext)
    {
        try { await billing.RefundAsync(ticket, errorContext, CancellationToken.None); }
        catch (Exception ex)
        {
            logger.LogError(ex, "Refund failed for reservation {ReservationId}", ticket.ReservationId);
        }
    }
}
