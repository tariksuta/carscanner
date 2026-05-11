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
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(15);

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

            using var response = await httpClient.GetAsync(sourceImageUrl,
                HttpCompletionOption.ResponseHeadersRead, cts.Token);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogInformation(
                    "Image fetch failed for {Url}: HTTP {Status}",
                    sourceImageUrl, (int)response.StatusCode);
                return null;
            }

            var contentType = response.Content.Headers.ContentType?.MediaType;
            if (contentType is null || !contentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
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
}
