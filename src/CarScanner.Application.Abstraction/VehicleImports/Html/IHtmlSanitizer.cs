namespace CarScanner.Application.Abstraction.VehicleImports.Html;

public interface IHtmlSanitizer
{
    string Sanitize(string html, Uri baseUri);

    IReadOnlyList<Uri> ExtractCandidateImageUrls(string html, Uri baseUri);
}
