using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.AI;

public sealed class OpenAIVehicleListingCrawlPlanner : IVehicleListingCrawlPlanner
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<OpenAIVehicleListingCrawlPlanner> _logger;
    private readonly string _apiKey;
    private readonly string _model;

    public OpenAIVehicleListingCrawlPlanner(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<OpenAIVehicleListingCrawlPlanner> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        _apiKey = configuration["OpenAI:ApiKey"]
            ?? throw new InvalidOperationException("OpenAI API key not configured");
        _model = configuration["OpenAI:Import:PlannerModel"]
            ?? configuration["OpenAI:Model"]
            ?? "gpt-4o-mini";

        _httpClient.BaseAddress = new Uri("https://api.openai.com/v1/");
        _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
    }

    public async Task<CrawlPlanOutcome> PlanAsync(
        CrawlPlanRequest request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var body = new
            {
                model = _model,
                messages = new object[]
                {
                    new { role = "system", content = SystemPrompt },
                    new { role = "user", content = BuildUserPrompt(request) }
                },
                max_tokens = 1024,
                response_format = new { type = "json_object" }
            };

            var json = JsonSerializer.Serialize(body);
            using var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync("chat/completions", content, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogError("OpenAI planner error: {Status} {Error}", response.StatusCode, err);
                return new CrawlPlanOutcome(EmptyPlan("AI planner request failed."), null);
            }

            var responseJson = await response.Content.ReadAsStringAsync(cancellationToken);
            return ParseResponse(responseJson);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during crawl planning for {Url}", request.SourceUrl);
            return new CrawlPlanOutcome(EmptyPlan($"Planner failed: {ex.Message}"), null);
        }
    }

    private static string BuildUserPrompt(CrawlPlanRequest request) =>
        $"Source URL: {request.SourceUrl}\n\nHTML:\n{request.SanitizedHtml}";

    private const string SystemPrompt = @"You are analyzing a page from a car rental company's public website to determine if it lists their fleet of vehicles for import.

Classify the page as one of:
- ""list"": A page showing multiple vehicles in a catalog/grid format. Extract the full URL to each vehicle's detail page.
- ""detail"": A page showing exactly one vehicle in detail.
- ""unknown"": The page does not appear to show vehicles for rent at all.

Also extract pagination URLs (links to subsequent pages of the same listing) if present.

Respond with valid JSON only, using this exact shape:
{
  ""pageType"": ""list"" | ""detail"" | ""unknown"",
  ""detailUrls"": [""https://example.com/cars/abc"", ...],
  ""paginationUrls"": [""https://example.com/cars?page=2"", ...],
  ""confidence"": 0.0 to 1.0,
  ""notes"": ""short explanation""
}

Only include URLs that are clearly vehicle detail pages. Do not invent URLs. If unsure, set pageType to ""unknown"" with low confidence.";

    private CrawlPlanOutcome ParseResponse(string responseJson)
    {
        using var doc = JsonDocument.Parse(responseJson);
        var root = doc.RootElement;

        TokenUsage? usage = null;
        if (root.TryGetProperty("usage", out var usageProp))
        {
            usage = new TokenUsage(
                usageProp.GetProperty("prompt_tokens").GetInt32(),
                usageProp.GetProperty("completion_tokens").GetInt32(),
                _model);
        }

        var content = root.GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString();

        if (string.IsNullOrWhiteSpace(content))
            return new CrawlPlanOutcome(EmptyPlan("Empty planner response."), usage);

        try
        {
            using var planDoc = JsonDocument.Parse(content);
            var p = planDoc.RootElement;

            var pageType = ParsePageType(p.TryGetProperty("pageType", out var pt) ? pt.GetString() : null);
            var detailUrls = ExtractStringArray(p, "detailUrls");
            var paginationUrls = ExtractStringArray(p, "paginationUrls");
            var confidence = p.TryGetProperty("confidence", out var cf) && cf.ValueKind == JsonValueKind.Number
                ? cf.GetDouble()
                : 0.0;
            var notes = p.TryGetProperty("notes", out var nt) ? nt.GetString() ?? string.Empty : string.Empty;

            return new CrawlPlanOutcome(
                new CrawlPlan(pageType, detailUrls, paginationUrls, confidence, notes),
                usage);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to parse planner JSON: {Content}", content);
            return new CrawlPlanOutcome(EmptyPlan("Failed to parse planner output."), usage);
        }
    }

    private static CrawlPlanPageType ParsePageType(string? raw) => raw?.ToLowerInvariant() switch
    {
        "list" => CrawlPlanPageType.List,
        "detail" => CrawlPlanPageType.Detail,
        _ => CrawlPlanPageType.Unknown
    };

    private static List<string> ExtractStringArray(JsonElement parent, string propertyName)
    {
        var result = new List<string>();
        if (!parent.TryGetProperty(propertyName, out var arr) || arr.ValueKind != JsonValueKind.Array)
            return result;

        foreach (var el in arr.EnumerateArray())
        {
            if (el.ValueKind == JsonValueKind.String)
            {
                var s = el.GetString();
                if (!string.IsNullOrWhiteSpace(s))
                    result.Add(s!);
            }
        }
        return result;
    }

    private static CrawlPlan EmptyPlan(string note) =>
        new(CrawlPlanPageType.Unknown, [], [], 0.0, note);
}
