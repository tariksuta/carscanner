using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using CarScanner.Application.Abstraction.AI;
using CarScanner.Application.Abstraction.AI.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.AI;

public sealed class OpenAIVehicleDataExtractor : IVehicleDataExtractor
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<OpenAIVehicleDataExtractor> _logger;
    private readonly string _apiKey;
    private readonly string _model;

    public OpenAIVehicleDataExtractor(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<OpenAIVehicleDataExtractor> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        _apiKey = configuration["OpenAI:ApiKey"]
            ?? throw new InvalidOperationException("OpenAI API key not configured");
        _model = configuration["OpenAI:Import:ExtractorModel"]
            ?? configuration["OpenAI:Model"]
            ?? "gpt-4o-mini";

        _httpClient.BaseAddress = new Uri("https://api.openai.com/v1/");
        _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
    }

    public async Task<VehicleExtractionOutcome> ExtractAsync(
        VehicleExtractionRequest request,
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
                max_tokens = 2048,
                response_format = new { type = "json_object" }
            };

            var json = JsonSerializer.Serialize(body);
            using var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync("chat/completions", content, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogError("OpenAI extractor error: {Status} {Error}", response.StatusCode, err);
                return new VehicleExtractionOutcome(null, null, $"AI service error: {response.StatusCode}");
            }

            var responseJson = await response.Content.ReadAsStringAsync(cancellationToken);
            return ParseResponse(responseJson);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during vehicle extraction for {Url}", request.DetailUrl);
            return new VehicleExtractionOutcome(null, null, $"Extractor failed: {ex.Message}");
        }
    }

    private static string BuildUserPrompt(VehicleExtractionRequest request)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Detail page URL: {request.DetailUrl}");
        if (request.CandidateImageUrls.Count > 0)
        {
            sb.AppendLine("Candidate image URLs found on the page:");
            foreach (var url in request.CandidateImageUrls.Take(20))
                sb.AppendLine($"- {url}");
        }
        sb.AppendLine();
        sb.AppendLine("HTML:");
        sb.AppendLine(request.SanitizedHtml);
        return sb.ToString();
    }

    private const string SystemPrompt = @"You extract structured vehicle data from a single car-rental detail page. Only return data that is clearly present on the page.

Respond with a single JSON object using this exact shape (use null when a field is not present):
{
  ""brand"": ""Volkswagen"",
  ""model"": ""Golf"",
  ""year"": 2022,
  ""licensePlate"": ""A12-B-345"",
  ""vin"": ""WVWZZZ1JZXW000001"",
  ""color"": ""White"",
  ""currentMileage"": 12500,
  ""fuel"": ""Petrol"" | ""Diesel"" | ""Hybrid"" | ""Electric"",
  ""gear"": ""Manual"" | ""Automatic"" | ""DSG"",
  ""powerKw"": 110,
  ""seats"": 5,
  ""imageUrls"": [""https://example.com/img1.jpg"", ...]
}

Rules:
- ""year"" must be a 4-digit integer.
- ""vin"" if present must be exactly 17 characters; otherwise set to null.
- ""fuel"" and ""gear"" must use one of the exact strings listed above.
- ""imageUrls"" should include the top 1 to 6 best vehicle photos from the candidate list provided (prefer high-resolution gallery images of the vehicle).
- Do not invent values. If a field is not on the page, return null.
- Return JSON only, no commentary.";

    private VehicleExtractionOutcome ParseResponse(string responseJson)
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
            return new VehicleExtractionOutcome(null, usage, "Empty extractor response.");

        try
        {
            using var payload = JsonDocument.Parse(content);
            var p = payload.RootElement;

            var dto = new VehicleExtractDto(
                Brand: GetStringOrNull(p, "brand"),
                Model: GetStringOrNull(p, "model"),
                Year: GetIntOrNull(p, "year"),
                LicensePlate: GetStringOrNull(p, "licensePlate"),
                Vin: GetStringOrNull(p, "vin"),
                Color: GetStringOrNull(p, "color"),
                CurrentMileage: GetIntOrNull(p, "currentMileage"),
                Fuel: GetStringOrNull(p, "fuel"),
                Gear: GetStringOrNull(p, "gear"),
                PowerKw: GetIntOrNull(p, "powerKw"),
                Seats: GetIntOrNull(p, "seats"),
                ImageUrls: GetStringArray(p, "imageUrls"));

            return new VehicleExtractionOutcome(dto, usage, null);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to parse extractor JSON: {Content}", content);
            return new VehicleExtractionOutcome(null, usage, $"Failed to parse: {ex.Message}");
        }
    }

    private static string? GetStringOrNull(JsonElement parent, string name)
    {
        if (!parent.TryGetProperty(name, out var el)) return null;
        if (el.ValueKind != JsonValueKind.String) return null;
        var s = el.GetString();
        return string.IsNullOrWhiteSpace(s) ? null : s;
    }

    private static int? GetIntOrNull(JsonElement parent, string name)
    {
        if (!parent.TryGetProperty(name, out var el)) return null;
        return el.ValueKind switch
        {
            JsonValueKind.Number when el.TryGetInt32(out var i) => i,
            JsonValueKind.String when int.TryParse(el.GetString(), out var i) => i,
            _ => null
        };
    }

    private static IReadOnlyList<string> GetStringArray(JsonElement parent, string name)
    {
        if (!parent.TryGetProperty(name, out var arr) || arr.ValueKind != JsonValueKind.Array)
            return [];
        var result = new List<string>();
        foreach (var el in arr.EnumerateArray())
        {
            if (el.ValueKind != JsonValueKind.String) continue;
            var s = el.GetString();
            if (!string.IsNullOrWhiteSpace(s))
                result.Add(s!);
        }
        return result;
    }
}
