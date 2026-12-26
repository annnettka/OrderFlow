using System.ComponentModel.DataAnnotations;

namespace OrderFlow.Orders.Api.Configuration;

public sealed class CorsOptions
{
    public const string SectionName = "Cors";

    [Required]
    public string[] AllowedOrigins { get; init; } = [];
}
