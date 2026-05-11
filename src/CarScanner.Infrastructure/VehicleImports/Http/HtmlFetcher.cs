using System.Net;
using System.Net.Http.Headers;
using CarScanner.Application.Abstraction.VehicleImports.Http;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.VehicleImports.Http;

public sealed class HtmlFetcher(
    HttpClient httpClient,
    ILogger<HtmlFetcher> logger)
    : IHtmlFetcher
{
    private const int MaxBodyBytes = 5 * 1024 * 1024;
    private const string UserAgent = "Mozilla/5.0 (compatible; CarScanner-Importer/1.0)";
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan[] RetryBackoffs = [TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(3)];

    public async Task<FetchResult> FetchAsync(Uri url, CancellationToken cancellationToken = default)
    {
        if (url.Scheme != Uri.UriSchemeHttp && url.Scheme != Uri.UriSchemeHttps)
            return new FetchResult(false, 0, null, null, false, "Only http(s) URLs are supported.");

        for (var attempt = 0; attempt <= RetryBackoffs.Length; attempt++)
        {
            try
            {
                using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                cts.CancelAfter(Timeout);

                using var req = new HttpRequestMessage(HttpMethod.Get, url);
                req.Headers.UserAgent.ParseAdd(UserAgent);
                req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/html"));
                req.Headers.AcceptLanguage.ParseAdd("en;q=0.8, *;q=0.5");

                using var response = await httpClient.SendAsync(req,
                    HttpCompletionOption.ResponseHeadersRead, cts.Token);

                var status = (int)response.StatusCode;

                if (IsRetryable(response.StatusCode) && attempt < RetryBackoffs.Length)
                {
                    logger.LogInformation(
                        "Retryable status {Status} fetching {Url}, attempt {Attempt}",
                        status, url, attempt + 1);
                    await Task.Delay(RetryBackoffs[attempt], cancellationToken);
                    continue;
                }

                if (!response.IsSuccessStatusCode)
                    return new FetchResult(false, status, null, response.Content.Headers.ContentType?.ToString(), false,
                        $"HTTP {status}");

                var contentType = response.Content.Headers.ContentType?.MediaType;
                if (contentType is not null && !contentType.Contains("html", StringComparison.OrdinalIgnoreCase))
                    return new FetchResult(false, status, null, contentType, false,
                        $"Unsupported content type '{contentType}'.");

                var contentLength = response.Content.Headers.ContentLength;
                if (contentLength is > MaxBodyBytes)
                    return new FetchResult(false, status, null, contentType, false,
                        $"Body exceeds {MaxBodyBytes} bytes.");

                await using var stream = await response.Content.ReadAsStreamAsync(cts.Token);
                var html = await ReadCappedAsync(stream, MaxBodyBytes, cts.Token);

                var jsRendered = LooksJsRendered(html);
                return new FetchResult(true, status, html, contentType, jsRendered, null);
            }
            catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                if (attempt < RetryBackoffs.Length)
                {
                    logger.LogInformation("Timeout fetching {Url}, retrying (attempt {Attempt})", url, attempt + 1);
                    await Task.Delay(RetryBackoffs[attempt], cancellationToken);
                    continue;
                }
                return new FetchResult(false, 0, null, null, false, "Request timed out.");
            }
            catch (HttpRequestException ex)
            {
                if (attempt < RetryBackoffs.Length)
                {
                    logger.LogInformation(ex, "Transient HTTP error fetching {Url}, retrying", url);
                    await Task.Delay(RetryBackoffs[attempt], cancellationToken);
                    continue;
                }
                return new FetchResult(false, 0, null, null, false, ex.Message);
            }
        }

        return new FetchResult(false, 0, null, null, false, "Exhausted retries.");
    }

    private static bool IsRetryable(HttpStatusCode status) =>
        status is HttpStatusCode.RequestTimeout
                or HttpStatusCode.TooManyRequests
                or HttpStatusCode.InternalServerError
                or HttpStatusCode.BadGateway
                or HttpStatusCode.ServiceUnavailable
                or HttpStatusCode.GatewayTimeout;

    private static async Task<string> ReadCappedAsync(Stream stream, int maxBytes, CancellationToken ct)
    {
        using var ms = new MemoryStream();
        var buffer = new byte[8192];
        var total = 0;
        int read;
        while ((read = await stream.ReadAsync(buffer.AsMemory(0, buffer.Length), ct)) > 0)
        {
            total += read;
            if (total > maxBytes)
            {
                await ms.WriteAsync(buffer.AsMemory(0, read - (total - maxBytes)), ct);
                break;
            }
            await ms.WriteAsync(buffer.AsMemory(0, read), ct);
        }
        return System.Text.Encoding.UTF8.GetString(ms.ToArray());
    }

    private static bool LooksJsRendered(string html)
    {
        if (string.IsNullOrWhiteSpace(html))
            return true;

        if (html.Contains("You need to enable JavaScript", StringComparison.OrdinalIgnoreCase))
            return true;

        if (html.Contains("<noscript", StringComparison.OrdinalIgnoreCase)
            && html.Contains("javascript", StringComparison.OrdinalIgnoreCase)
            && html.Length < 4000)
            return true;

        return false;
    }
}
