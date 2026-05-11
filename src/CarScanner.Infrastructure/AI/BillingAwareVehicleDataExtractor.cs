using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Abstraction.Billing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.AI;

public sealed class BillingAwareVehicleDataExtractor(
    IVehicleDataExtractor inner,
    IBillingService billing,
    IConfiguration configuration,
    ILogger<BillingAwareVehicleDataExtractor> logger)
    : IVehicleDataExtractor
{
    private const string Feature = "ImportExtraction";
    private const decimal DefaultMaxCostUsd = 0.05m;

    public async Task<VehicleExtractionOutcome> ExtractAsync(
        VehicleExtractionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!IsEnforcementEnabled())
            return await inner.ExtractAsync(request, cancellationToken);

        var model = configuration["OpenAI:Import:ExtractorModel"]
            ?? configuration["OpenAI:Model"]
            ?? "gpt-4o-mini";
        var maxCost = ParseDecimal(configuration["OpenAI:Import:ExtractorMaxCostUsd"]) ?? DefaultMaxCostUsd;

        var reserve = await billing.ReserveAmountAsync(maxCost, model, Feature, relatedEntityId: null, cancellationToken);
        if (reserve.IsFailure)
        {
            logger.LogWarning(
                "Import extraction blocked by billing: {Code} - {Message}",
                reserve.Error.Code, reserve.Error.Message);
            return new VehicleExtractionOutcome(null, null, reserve.Error.Message);
        }

        var ticket = reserve.Value;
        VehicleExtractionOutcome outcome;
        try
        {
            outcome = await inner.ExtractAsync(request, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Extractor threw; refunding reservation {ReservationId}", ticket.ReservationId);
            await SafeRefundAsync(ticket, ex.Message);
            throw;
        }

        try
        {
            if (outcome.Vehicle is not null && outcome.Usage is not null)
            {
                await billing.CommitAsync(ticket, outcome.Usage, fallbackContext: null, cancellationToken);
            }
            else if (outcome.Vehicle is not null)
            {
                await billing.CommitAsync(ticket, usage: null,
                    fallbackContext: "Extractor response missing usage block", cancellationToken);
            }
            else
            {
                await billing.RefundAsync(ticket, outcome.Error, cancellationToken);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex,
                "Billing reconciliation failed for extractor reservation {ReservationId}",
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
