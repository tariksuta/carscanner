namespace CarScanner.Application.Abstraction.Tenant;

/// <summary>
/// AsyncLocal-backed ambient tenant override used by background services.
/// When set, the resolved <see cref="ITenantProvider.TenantId"/> returns this value
/// regardless of the HTTP context. Used by jobs that legitimately operate across
/// tenants (e.g. <c>VehicleImportHostedService</c>) and need to temporarily impersonate
/// a tenant for the duration of processing one job.
/// </summary>
public static class BackgroundTenantScope
{
    private static readonly AsyncLocal<Guid?> Ambient = new();

    public static Guid? Current => Ambient.Value;

    public static IDisposable Begin(Guid tenantId)
    {
        var previous = Ambient.Value;
        Ambient.Value = tenantId;
        return new Scope(previous);
    }

    private sealed class Scope(Guid? previous) : IDisposable
    {
        public void Dispose() => Ambient.Value = previous;
    }
}
