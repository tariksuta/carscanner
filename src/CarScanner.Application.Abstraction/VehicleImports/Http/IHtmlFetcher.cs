namespace CarScanner.Application.Abstraction.VehicleImports.Http;

public interface IHtmlFetcher
{
    Task<FetchResult> FetchAsync(Uri url, CancellationToken cancellationToken = default);
}
