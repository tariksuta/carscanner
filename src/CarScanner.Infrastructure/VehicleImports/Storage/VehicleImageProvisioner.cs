using CarScanner.Application.Abstraction.Imaging;
using CarScanner.Application.Abstraction.Storage;
using CarScanner.Application.Abstraction.VehicleImports;
using Microsoft.Extensions.Logging;

namespace CarScanner.Infrastructure.VehicleImports.Storage;

public sealed class VehicleImageProvisioner(
    HttpClient httpClient,
    IImageProcessingService imageProcessor,
    IFileStorageService fileStorage,
    ILogger<VehicleImageProvisioner> logger)
    : IVehicleImageProvisioner
{
    private const int MaxBodyBytes = 8 * 1024 * 1024;
    private const string ContainerName = "vehicle-images";
    private const string UserAgent =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(15);
    private static readonly HashSet<string> ImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff", ".avif"
    };

    public async Task<string?> ProvisionAsync(
        Guid vehicleId,
        Uri sourceImageUrl,
        CancellationToken cancellationToken = default)
    {
        if (sourceImageUrl.Scheme != Uri.UriSchemeHttp && sourceImageUrl.Scheme != Uri.UriSchemeHttps)
            return null;

        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(Timeout);

            using var request = new HttpRequestMessage(HttpMethod.Get, sourceImageUrl);
            request.Headers.UserAgent.ParseAdd(UserAgent);
            request.Headers.Accept.ParseAdd("image/avif,image/webp,image/apng,image/*,*/*;q=0.8");
            // Refer to the host's own homepage so hotlink protection passes.
            var referer = $"{sourceImageUrl.Scheme}://{sourceImageUrl.Host}/";
            request.Headers.Referrer = new Uri(referer);

            using var response = await httpClient.SendAsync(request,
                HttpCompletionOption.ResponseHeadersRead, cts.Token);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogInformation(
                    "Image fetch failed for {Url}: HTTP {Status}",
                    sourceImageUrl, (int)response.StatusCode);
                return null;
            }

            var contentType = response.Content.Headers.ContentType?.MediaType;
            var looksLikeImage = IsImageContentType(contentType) || HasImageExtension(sourceImageUrl);
            if (!looksLikeImage)
            {
                logger.LogInformation(
                    "Skipping non-image content-type {ContentType} for {Url}",
                    contentType, sourceImageUrl);
                return null;
            }

            var contentLength = response.Content.Headers.ContentLength;
            if (contentLength is > MaxBodyBytes)
            {
                logger.LogInformation(
                    "Image too large ({Bytes} bytes) for {Url}",
                    contentLength, sourceImageUrl);
                return null;
            }

            await using var rawStream = await response.Content.ReadAsStreamAsync(cts.Token);
            using var ms = new MemoryStream();

            var buffer = new byte[8192];
            var total = 0;
            int read;
            while ((read = await rawStream.ReadAsync(buffer.AsMemory(), cts.Token)) > 0)
            {
                total += read;
                if (total > MaxBodyBytes)
                {
                    logger.LogInformation("Image body exceeded cap during streaming for {Url}", sourceImageUrl);
                    return null;
                }
                await ms.WriteAsync(buffer.AsMemory(0, read), cts.Token);
            }
            ms.Position = 0;

            var processed = await imageProcessor.ProcessAsync(ms, cancellationToken);
            var fileName = $"{vehicleId}/{Guid.NewGuid()}{processed.Extension}";

            var blobUrl = await fileStorage.UploadFileAsync(
                processed.Stream,
                fileName,
                processed.ContentType,
                ContainerName,
                cancellationToken);

            return blobUrl;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Image provisioning failed for {Url}", sourceImageUrl);
            return null;
        }
    }

    private static bool IsImageContentType(string? contentType) =>
        contentType is not null
        && (contentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase)
            || contentType.Equals("application/octet-stream", StringComparison.OrdinalIgnoreCase)
            || contentType.Equals("binary/octet-stream", StringComparison.OrdinalIgnoreCase));

    private static bool HasImageExtension(Uri url)
    {
        var path = url.AbsolutePath;
        var dot = path.LastIndexOf('.');
        if (dot < 0 || dot >= path.Length - 1) return false;
        var ext = path[dot..];
        return ImageExtensions.Contains(ext);
    }
}
