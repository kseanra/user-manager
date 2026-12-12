using Microsoft.AspNetCore.Mvc.Testing;

namespace UserManager.Tests;

/// <summary>
/// Starts the real API in memory. Each test class gets its own instance (and so its own
/// in-memory users), because xUnit creates the fixture per class.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>
{
}
