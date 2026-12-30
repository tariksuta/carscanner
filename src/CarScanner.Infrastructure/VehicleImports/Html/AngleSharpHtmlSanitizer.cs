using AngleSharp;
using AngleSharp.Dom;
using AngleSharp.Html.Dom;
using AngleSharp.Html.Parser;
using CarScanner.Application.Abstraction.VehicleImports.Html;

namespace CarScanner.Infrastructure.VehicleImports.Html;

public sealed class AngleSharpHtmlSanitizer : IHtmlSanitizer
{
    private const int MaxSanitizedBytes = 60 * 1024;

    private static readonly string[] DroppedTags =
    [
        "script", "style", "noscript", "svg", "nav", "footer", "header",
        "iframe", "object", "embed", "form", "button", "input", "select", "textarea"
    ];

    private static readonly string[] DroppedAttributes =
    [
        "style", "class", "onclick", "onload", "onerror", "onmouseover", "onfocus", "onblur"
    ];

    private static readonly IConfiguration AngleSharpConfig = Configuration.Default;

    public string Sanitize(string html, Uri baseUri)
    {
        if (string.IsNullOrWhiteSpace(html))
            return string.Empty;

        var parser = new HtmlParser(new HtmlParserOptions(), BrowsingContext.New(AngleSharpConfig));
        using var doc = parser.ParseDocument(html);

        foreach (var tag in DroppedTags)
        {
            foreach (var el in doc.QuerySelectorAll(tag).ToArray())
                el.Parent?.RemoveChild(el);
        }

        foreach (var node in EnumerateComments(doc).ToArray())
            node.Parent?.RemoveChild(node);

        foreach (var el in doc.QuerySelectorAll("*").ToArray())
        {
            foreach (var attr in DroppedAttributes)
                el.RemoveAttribute(attr);

            RewriteAttributeToAbsolute(el, "src", baseUri);
            RewriteAttributeToAbsolute(el, "href", baseUri);
            RewriteAttributeToAbsolute(el, "data-src", baseUri);
            RewriteAttributeToAbsolute(el, "srcset", baseUri);

            foreach (var attr in el.Attributes.ToArray())
            {
                if (attr.Value is null) continue;
                if (attr.Value.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                    el.RemoveAttribute(attr.Name);
            }
        }

        var body = doc.Body?.InnerHtml ?? string.Empty;
        var collapsed = CollapseWhitespace(body);

        if (collapsed.Length > MaxSanitizedBytes)
        {
            var main = doc.QuerySelector("main")?.InnerHtml
                ?? FindHeaviestContainer(doc)?.InnerHtml
                ?? collapsed;
            collapsed = CollapseWhitespace(main);
        }

        if (collapsed.Length > MaxSanitizedBytes)
            collapsed = collapsed[..MaxSanitizedBytes];

        return collapsed;
    }

    public IReadOnlyList<Uri> ExtractCandidateImageUrls(string html, Uri baseUri)
    {
        if (string.IsNullOrWhiteSpace(html))
            return [];

        var parser = new HtmlParser(new HtmlParserOptions(), BrowsingContext.New(AngleSharpConfig));
        using var doc = parser.ParseDocument(html);

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var result = new List<Uri>();

        foreach (var img in doc.QuerySelectorAll("img"))
        {
            TryAdd(img.GetAttribute("src"));
            TryAdd(img.GetAttribute("data-src"));
        }

        foreach (var source in doc.QuerySelectorAll("picture source, source"))
        {
            TryAdd(source.GetAttribute("srcset")?.Split(' ').FirstOrDefault());
        }

        foreach (var meta in doc.QuerySelectorAll("meta[property='og:image'], meta[name='og:image']"))
        {
            TryAdd(meta.GetAttribute("content"));
        }

        return result;

        void TryAdd(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return;
            if (raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return;

            Uri? abs = null;
            if (Uri.TryCreate(raw, UriKind.Absolute, out var direct))
                abs = direct;
            else if (Uri.TryCreate(baseUri, raw, out var rel))
                abs = rel;

            if (abs is null) return;
            if (abs.Scheme != Uri.UriSchemeHttp && abs.Scheme != Uri.UriSchemeHttps) return;

            if (seen.Add(abs.ToString()))
                result.Add(abs);
        }
    }

    private static void RewriteAttributeToAbsolute(IElement el, string attrName, Uri baseUri)
    {
        var raw = el.GetAttribute(attrName);
        if (string.IsNullOrWhiteSpace(raw)) return;
        if (raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
        {
            el.RemoveAttribute(attrName);
            return;
        }
        if (Uri.TryCreate(raw, UriKind.Absolute, out _))
            return;
        if (Uri.TryCreate(baseUri, raw, out var abs))
            el.SetAttribute(attrName, abs.ToString());
    }

    private static IEnumerable<INode> EnumerateComments(IDocument doc)
    {
        var stack = new Stack<INode>();
        stack.Push(doc);
        while (stack.Count > 0)
        {
            var node = stack.Pop();
            foreach (var child in node.ChildNodes)
            {
                if (child.NodeType == NodeType.Comment)
                    yield return child;
                else
                    stack.Push(child);
            }
        }
    }

    private static IElement? FindHeaviestContainer(IDocument doc)
    {
        IElement? best = null;
        var bestLen = 0;
        foreach (var el in doc.QuerySelectorAll("article, section, div"))
        {
            var len = el.TextContent.Length;
            if (len > bestLen)
            {
                bestLen = len;
                best = el;
            }
        }
        return best;
    }

    private static string CollapseWhitespace(string input)
    {
        if (string.IsNullOrEmpty(input)) return string.Empty;
        var sb = new System.Text.StringBuilder(input.Length);
        var prevSpace = false;
        foreach (var ch in input)
        {
            if (char.IsWhiteSpace(ch))
            {
                if (!prevSpace) sb.Append(' ');
                prevSpace = true;
            }
            else
            {
                sb.Append(ch);
                prevSpace = false;
            }
        }
        return sb.ToString().Trim();
    }
}
