using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace OrderFlow.IntegrationTests;

public sealed class ApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task LivenessDoesNotRequireExternalDependencies()
    {
        using var client = factory.CreateClient();
        using var response = await client.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Healthy", json.GetProperty("status").GetString());
    }

    [Fact]
    public async Task ReadinessReturnsUnavailableWithoutLeakingExceptionDetails()
    {
        using var unhealthyFactory = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Configure<HealthCheckServiceOptions>(options =>
            {
                options.Registrations.Clear();
                options.Registrations.Add(new HealthCheckRegistration("test-dependency",
                    new UnhealthyCheck(), HealthStatus.Unhealthy, ["ready"]));
            })));
        using var client = unhealthyFactory.CreateClient();
        using var response = await client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Unhealthy", body);
        Assert.DoesNotContain("sensitive-internal-detail", body);
    }

    [Theory]
    [InlineData("unexpected", 500)]
    [InlineData("domain", 400)]
    [InlineData("validation", 400)]
    public async Task ErrorsUseProblemDetails(string error, int status)
    {
        using var client = factory.CreateClient();
        using var response = await client.GetAsync($"/_tests/errors/{error}");
        Assert.Equal(status, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("sensitive-internal-detail", body);
        using var json = JsonDocument.Parse(body);
        Assert.True(json.RootElement.TryGetProperty("traceId", out _));
        if (error == "validation")
        {
            Assert.True(json.RootElement.GetProperty("errors").TryGetProperty("Currency", out _));
        }
    }

    [Fact]
    public async Task CorsAllowsOnlyConfiguredOrigin()
    {
        using var client = factory.CreateClient();
        foreach (var (origin, allowed) in new[] { ("http://localhost:5173", true), ("https://untrusted.example", false) })
        {
            using var request = new HttpRequestMessage(HttpMethod.Options, "/api");
            request.Headers.Add("Origin", origin);
            request.Headers.Add("Access-Control-Request-Method", "GET");
            using var response = await client.SendAsync(request);
            Assert.Equal(allowed, response.Headers.Contains("Access-Control-Allow-Origin"));
        }
    }

    [Fact]
    public async Task OpenApiIsAvailableOnlyInDevelopment()
    {
        using var client = factory.CreateClient();
        using var response = await client.GetAsync("/openapi/v1.json");
        response.EnsureSuccessStatusCode();
        using var productionFactory = factory.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        using var productionClient = productionFactory.CreateClient();
        using var productionResponse = await productionClient.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.NotFound, productionResponse.StatusCode);
    }

    private sealed class UnhealthyCheck : IHealthCheck
    {
        public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default) =>
            Task.FromResult(HealthCheckResult.Unhealthy("sensitive-internal-detail"));
    }
}
