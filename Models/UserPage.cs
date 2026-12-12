namespace user_manager.Models;

/// <summary>
/// One page of users. <see cref="NextCursor"/> is an opaque token for the next page, or null
/// when this is the last page.
/// </summary>
public record UserPage(IReadOnlyList<User> Items, string? NextCursor);
