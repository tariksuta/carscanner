using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using CarScanner.Application.Abstraction.Billing;
using CarScanner.Application.Abstraction.Tenant;
using CarScanner.Application.Abstraction.VehicleImports.Html;
using CarScanner.Application.Abstraction.VehicleImports.Http;
using CarScanner.Domain.Aggregates.VehicleImportAggregate;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Repository;
using CarScanner.Domain.Enums;
using CarScanner.SharedKernel.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.VehicleImports.BackgroundJobs;

/// <summary>
/// Periodically polls for VehicleImportJob rows in <see cref="VehicleImportJobStatus.Extracting"/>
/// and processes their items via the LLM extractor. Cross-tenant: uses <see cref="BackgroundTenantScope"/>
/// to impersonate each job's tenant for the duration of processing, so EF tenant filter, billing
/// reservation, and audit ledger all attribute correctly.
/// </summary>
public sealed class VehicleImportHostedService(
    IServiceScopeFactory scopeFactory,
    ILogger<VehicleImportHostedService> logger)
    : BackgroundService
{
    private static readonly TimeSpan TickInterval = TimeSpan.FromSeconds(30);
    private const int MaxJobsPerTick = 5;
    private const int MaxAttemptsPerItem = 5;

    private static readonly System.Text.Json.JsonSerializerOptions JsonOptions =
        new(System.Text.Json.JsonSerializerDefaults.Web);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("VehicleImportHostedService started.");
        using var timer = new PeriodicTimer(TickInterval);

        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await ProcessOnceAsync(stoppingToken); }
                catch (Exception ex)
                {
                    logger.LogError(ex, "VehicleImport tick failed");
                }
            }
        }
        catch (OperationCanceledException)
        {
            logger.LogInformation("VehicleImportHostedService cancelled — shutdown in progress.");
        }
    }

    private async Task ProcessOnceAsync(CancellationToken ct)
    {
        IReadOnlyList<(Guid Id, Guid TenantId)> targets;
        using (var probeScope = scopeFactory.CreateScope())
        {
            var repo = probeScope.ServiceProvider.GetRequiredService<IVehicleImportJobRepository>();
            var jobs = await repo.GetExtractingJobsAsync(MaxJobsPerTick, ct);
            targets = jobs.Select(j => (j.Id, j.TenantId)).ToList();
        }

        foreach (var (jobId, tenantId) in targets)
        {
            if (ct.IsCancellationRequested) return;
            if (tenantId == Guid.Empty) continue;

            using (BackgroundTenantScope.Begin(tenantId))
            {
                await ProcessJobItemsAsync(jobId, ct);
            }
        }
    }

    private async Task ProcessJobItemsAsync(Guid jobId, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            Guid? nextItemId;
            string nextItemUrl;
            VehicleImportJob? jobSnapshot;

            using (var scope = scopeFactory.CreateScope())
            {
                var repo = scope.ServiceProvider.GetRequiredService<IVehicleImportJobRepository>();
                jobSnapshot = await repo.GetByIdWithItemsAsync(jobId, ct);
                if (jobSnapshot is null)
                    return;

                if (jobSnapshot.Status != VehicleImportJobStatus.Extracting)
                {
                    logger.LogInformation(
                        "Job {JobId} no longer Extracting (status={Status}); skipping",
                        jobId, jobSnapshot.Status);
                    return;
                }

                var pending = jobSnapshot.Items
                    .Where(i => i.Status == VehicleImportItemStatus.Discovered)
                    .OrderBy(i => i.SourceUrl, StringComparer.Ordinal)
                    .FirstOrDefault();

                if (pending is null)
                {
                    await FinalizeJobAsync(scope, jobSnapshot, ct);
                    return;
                }

                nextItemId = pending.Id;
                nextItemUrl = pending.SourceUrl;
            }

            await ProcessSingleItemAsync(jobId, nextItemId.Value, nextItemUrl, ct);
        }
    }

    private async Task ProcessSingleItemAsync(Guid jobId, Guid itemId, string sourceUrl, CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IVehicleImportJobRepository>();
        var fetcher = scope.ServiceProvider.GetRequiredService<IHtmlFetcher>();
        var sanitizer = scope.ServiceProvider.GetRequiredService<IHtmlSanitizer>();
        var extractor = scope.ServiceProvider.GetRequiredService<IVehicleDataExtractor>();
        var uow = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

        var job = await repo.GetByIdWithItemsAsync(jobId, ct);
        if (job is null || job.Status != VehicleImportJobStatus.Extracting)
            return;

        var item = job.Items.FirstOrDefault(i => i.Id == itemId);
        if (item is null || item.Status != VehicleImportItemStatus.Discovered)
            return;

        job.IncrementItemExtractionAttempts(itemId);

        if (!Uri.TryCreate(sourceUrl, UriKind.Absolute, out var detailUri))
        {
            job.MarkItemFailed(itemId, "Invalid item URL.");
            await uow.SaveChangesAsync(ct);
            return;
        }

        var fetch = await fetcher.FetchAsync(detailUri, ct);
        if (!fetch.IsSuccess || string.IsNullOrWhiteSpace(fetch.Html))
        {
            if (item.ExtractionAttempts >= MaxAttemptsPerItem)
                job.MarkItemFailed(itemId, fetch.ErrorReason ?? "Fetch failed");
            await uow.SaveChangesAsync(ct);
            return;
        }

        if (fetch.IsLikelyJsRendered)
        {
            job.MarkItemFailed(itemId, "Detail page requires JavaScript to render.");
            await uow.SaveChangesAsync(ct);
            return;
        }

        var sanitized = sanitizer.Sanitize(fetch.Html, detailUri);
        var imageUrls = sanitizer.ExtractCandidateImageUrls(fetch.Html, detailUri)
            .Select(u => u.ToString())
            .Take(20)
            .ToList();

        var outcome = await extractor.ExtractAsync(
            new VehicleExtractionRequest(sourceUrl, sanitized, imageUrls),
            ct);

        if (outcome.Vehicle is null)
        {
            if (item.ExtractionAttempts >= MaxAttemptsPerItem)
                job.MarkItemFailed(itemId, outcome.Error ?? "Extractor returned no vehicle.");
            await uow.SaveChangesAsync(ct);
            return;
        }

        var json = System.Text.Json.JsonSerializer.Serialize(outcome.Vehicle, JsonOptions);
        var cost = EstimateCostFromUsage(outcome.Usage);
        var apply = job.ApplyItemExtraction(itemId, json, cost, DateTime.UtcNow);
        if (apply.IsFailure)
        {
            logger.LogWarning(
                "ApplyItemExtraction failed for {JobId}/{ItemId}: {Error}",
                jobId, itemId, apply.Error.Message);
        }

        await uow.SaveChangesAsync(ct);
    }

    private async Task FinalizeJobAsync(IServiceScope scope, VehicleImportJob job, CancellationToken ct)
    {
        var billing = scope.ServiceProvider.GetRequiredService<IBillingService>();
        var uow = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

        if (job.ReservationId is { } reservationId)
        {
            await billing.ReleaseReservationAsync(
                reservationId,
                "Import extraction completed",
                ct);
        }

        var ready = job.MarkReadyForReview();
        if (ready.IsFailure)
        {
            logger.LogWarning(
                "MarkReadyForReview failed for {JobId}: {Error}",
                job.Id, ready.Error.Message);
            return;
        }

        await uow.SaveChangesAsync(ct);
        logger.LogInformation("Job {JobId} ready for review.", job.Id);
    }

    private static decimal EstimateCostFromUsage(TokenUsage? usage)
    {
        if (usage is null) return 0m;
        return usage.TotalTokens * 0.00001m;
    }
}
