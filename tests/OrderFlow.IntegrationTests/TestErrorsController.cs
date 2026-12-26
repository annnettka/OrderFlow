using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Orders.Domain.Exceptions;

namespace OrderFlow.IntegrationTests;

// Registered only by ApiFactory. These routes never ship with the API.
[ApiController]
[Route("_tests/errors")]
public sealed class TestErrorsController : ControllerBase
{
    [HttpGet("unexpected")]
    public IActionResult Unexpected() => throw new InvalidOperationException("sensitive-internal-detail");

    [HttpGet("domain")]
    public IActionResult Domain() => throw new DomainException("A domain rule failed.");

    [HttpGet("validation")]
    public IActionResult Validation() => throw new ValidationException([new ValidationFailure("Currency", "Currency is required.")]);
}
