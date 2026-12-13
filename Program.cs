using user_manager.RateLimiting;
using user_manager.Repositories;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
// Add API documentation services
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Add SPA services
// builder.Services.AddSpaStaticFiles(configuration =>
// {
//     configuration.RootPath = "frontend/build";
// });

// Add CORS policy for development (optional, only needed during development)
builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactApp", policy =>
    {
        policy.WithOrigins("http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

builder.Services.AddSingleton<IUserRepository, UserRepository>();

// Per-client limit on POST, PUT and DELETE, configured from RateLimiting:Writes.
builder.Services.AddWriteRateLimiting();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

//app.UseHttpsRedirection();

// Use CORS policy (only needed during development)
if (app.Environment.IsDevelopment())
{
    app.UseCors("ReactApp");
}

// Serve static files from React build
// app.UseStaticFiles();
// if (!app.Environment.IsDevelopment())
// {
//     app.UseSpaStaticFiles();
// }

// Serve the built React app from frontend/build
// Only when it has been built: the API (and its tests) must also run without it.
var spaRoot = Path.Combine(builder.Environment.ContentRootPath, "frontend", "build");
var hasSpa = Directory.Exists(spaRoot);
var spaFiles = hasSpa ? new Microsoft.Extensions.FileProviders.PhysicalFileProvider(spaRoot) : null;
if (spaFiles != null)
{
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = spaFiles });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = spaFiles });
}

// After routing (added implicitly at the start), so it sees each endpoint's policy.
app.UseRateLimiter();

app.MapControllers();

// Non-API routes fall back to index.html so React Router can handle them
if (spaFiles != null)
{
    app.MapFallbackToFile("index.html", new StaticFileOptions { FileProvider = spaFiles });
}

// Configure SPA
// app.UseSpa(spa =>
// {
//     spa.Options.SourcePath = "frontend";

//     if (app.Environment.IsDevelopment())
//     {
//         // In development, proxy to the React dev server
//         spa.UseProxyToSpaDevelopmentServer("http://localhost:3000");
//     }
// });

app.Run();

// Lets the integration tests (WebApplicationFactory<Program>) reach the entry point.
public partial class Program { }
