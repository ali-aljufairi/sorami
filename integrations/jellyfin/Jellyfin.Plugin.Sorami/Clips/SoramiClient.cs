using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Jellyfin.Plugin.Sorami.Clips;

/// <summary>Talks to Sorami with the learner's link token.</summary>
public interface ISoramiClient
{
    Task<SyncResult> SendAsync(Uri syncUrl, string token, SyncRequest request, CancellationToken cancellationToken);

    /// <summary>Returns the learner's choices, or null when this Sorami has no show list yet.</summary>
    Task<ShowsAnswer?> ShowsAsync(Uri syncUrl, string token, ShowsRequest request, CancellationToken cancellationToken);

    Task<IReadOnlyList<string?>> CheckAsync(Uri syncUrl, string token, CheckRequest request, CancellationToken cancellationToken);
}

public sealed class SoramiClient(IHttpClientFactory factory) : ISoramiClient
{
    public const string HttpClientName = "Sorami";

    public async Task<SyncResult> SendAsync(Uri syncUrl, string token, SyncRequest request, CancellationToken cancellationToken)
    {
        var client = factory.CreateClient(HttpClientName);
        for (var attempt = 0; ; attempt++)
        {
            using var message = new HttpRequestMessage(HttpMethod.Post, syncUrl)
            {
                Content = JsonContent.Create(request),
            };
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            using var response = await client.SendAsync(message, cancellationToken).ConfigureAwait(false);
            if (response.StatusCode == HttpStatusCode.TooManyRequests && attempt == 0)
            {
                var wait = response.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(10);
                await Task.Delay(TimeSpan.FromSeconds(Math.Clamp(wait.TotalSeconds, 1, 60)), cancellationToken).ConfigureAwait(false);
                continue;
            }

            if (response.IsSuccessStatusCode)
            {
                return await response.Content.ReadFromJsonAsync<SyncResult>(cancellationToken).ConfigureAwait(false)
                    ?? throw new InvalidOperationException("Sorami sent an empty answer.");
            }

            throw new InvalidOperationException(await Reason(response, cancellationToken).ConfigureAwait(false));
        }
    }

    private async Task<HttpResponseMessage> PostAsync<T>(Uri url, string token, T body, CancellationToken cancellationToken)
    {
        var client = factory.CreateClient(HttpClientName);
        using var message = new HttpRequestMessage(HttpMethod.Post, url) { Content = JsonContent.Create(body) };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await client.SendAsync(message, cancellationToken).ConfigureAwait(false);
    }

    public async Task<ShowsAnswer?> ShowsAsync(Uri syncUrl, string token, ShowsRequest request, CancellationToken cancellationToken)
    {
        using var response = await PostAsync(new Uri(syncUrl, "shows"), token, request, cancellationToken).ConfigureAwait(false);
        if ((int)response.StatusCode is (>= 300 and < 400) or 401 or 404 or 405)
        {
            return null;
        }

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(await Reason(response, cancellationToken).ConfigureAwait(false));
        }

        return await response.Content.ReadFromJsonAsync<ShowsAnswer>(cancellationToken).ConfigureAwait(false) is { Selected: not null } answer
            ? answer
            : throw new InvalidOperationException("Sorami sent an empty answer.");
    }

    public async Task<IReadOnlyList<string?>> CheckAsync(Uri syncUrl, string token, CheckRequest request, CancellationToken cancellationToken)
    {
        using var response = await PostAsync(new Uri(syncUrl, "check"), token, request, cancellationToken).ConfigureAwait(false);
        response.EnsureSuccessStatusCode();
        var answer = await response.Content.ReadFromJsonAsync<CheckAnswer>(cancellationToken).ConfigureAwait(false);
        return answer?.Lines is { } lines && lines.Count == request.Lines.Count
            ? lines
            : throw new InvalidDataException("Invalid check response.");
    }

    private static async Task<string> Reason(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var status = (int)response.StatusCode;
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            return "Sorami did not accept the link token. Link the server again on Sorami's Clips page.";
        }

        try
        {
            using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false));
            if (body.RootElement.ValueKind == JsonValueKind.Object
                && body.RootElement.TryGetProperty("error", out var error)
                && error.ValueKind == JsonValueKind.String)
            {
                return $"Sorami answered {status}: {error.GetString()}";
            }
        }
        catch (JsonException)
        {
        }

        return $"Sorami answered {status}.";
    }
}
