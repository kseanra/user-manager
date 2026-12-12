using System.ComponentModel.DataAnnotations;

namespace user_manager.Models;

/// <summary>
/// The query string of GET /api/users/page. [ApiController] validates it before the action
/// runs, so a bad limit or sort is answered with a 400 ValidationProblemDetails.
/// </summary>
public class UserPageQuery
{
    [Range(1, 100, ErrorMessage = "limit must be between 1 and 100.")]
    public int Limit { get; set; } = 20;

    /// <summary>The opaque nextCursor from a previous page, or null for the first page.</summary>
    public string? Cursor { get; set; }

    /// <summary>Keeps users whose name contains this text, ignoring case.</summary>
    public string? Name { get; set; }

    [RegularExpression("^-?(id|name)$", ErrorMessage = "sort must be id, -id, name or -name.")]
    public string Sort { get; set; } = "id";
}
