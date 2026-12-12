using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;
using user_manager.Models;

namespace user_manager.Services;

/// <summary>
/// Keyset (cursor) pagination over users. The cursor holds the sort key of the last user on the
/// page, so the next page is "everything after that key": the same query a database answers with
/// one index seek, however deep the page.
/// </summary>
public static class UserPager
{
    private static readonly StringComparer NameComparer = StringComparer.OrdinalIgnoreCase;

    /// <summary>
    /// Builds one page. Returns false when the cursor can't be read, or was issued for a different
    /// sort or filter than this query.
    /// </summary>
    public static bool TryGetPage(IEnumerable<User> source, UserPageQuery query, [NotNullWhen(true)] out UserPage? page)
    {
        page = null;
        var sort = query.Sort;
        var descending = sort.StartsWith('-');
        var byName = sort.TrimStart('-') == "name";
        var filter = string.IsNullOrWhiteSpace(query.Name) ? null : query.Name.Trim();

        // Copy first: the repository hands out its live list, and other requests may change it.
        IEnumerable<User> users = source.ToList();

        if (filter is not null)
        {
            users = users.Where(u => u.Name is not null && u.Name.Contains(filter, StringComparison.OrdinalIgnoreCase));
        }

        if (query.Cursor is not null)
        {
            if (!TryDecode(query.Cursor, out var cursor)
                || cursor.Sort != sort
                || !string.Equals(cursor.Name, filter, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            PageCursor after = cursor;
            users = users.Where(u => Compare(u, after, byName, descending) > 0);
        }

        // Ask for one more than the limit: if it exists, there is a next page. This is how the
        // last page gets a null cursor even when it is exactly full.
        var window = Order(users, byName, descending).Take(query.Limit + 1).ToList();
        var items = window.Take(query.Limit).ToList();

        string? next = null;
        if (window.Count > query.Limit)
        {
            var last = items[^1];
            next = Encode(new PageCursor(sort, filter, byName ? last.Name ?? string.Empty : null, last.Id));
        }

        page = new UserPage(items, next);
        return true;
    }

    private static IEnumerable<User> Order(IEnumerable<User> users, bool byName, bool descending) =>
        (byName, descending) switch
        {
            (true, false) => users.OrderBy(u => u.Name ?? string.Empty, NameComparer).ThenBy(u => u.Id),
            (true, true) => users.OrderByDescending(u => u.Name ?? string.Empty, NameComparer).ThenByDescending(u => u.Id),
            (false, false) => users.OrderBy(u => u.Id),
            (false, true) => users.OrderByDescending(u => u.Id),
        };

    /// <summary>Positive when the user comes after the cursor in this sort order.</summary>
    private static int Compare(User user, PageCursor cursor, bool byName, bool descending)
    {
        var result = byName ? NameComparer.Compare(user.Name ?? string.Empty, cursor.LastName ?? string.Empty) : 0;
        if (result == 0) result = user.Id.CompareTo(cursor.LastId);
        return descending ? -result : result;
    }

    // The cursor is base64url-encoded JSON: URL-safe and opaque to clients, but not secret. It
    // only says where to continue, so a forged one can't reveal anything a client couldn't ask
    // for directly; sign it (Data Protection or an HMAC) if it ever carries more than that.
    private static string Encode(PageCursor cursor) =>
        WebEncoders.Base64UrlEncode(JsonSerializer.SerializeToUtf8Bytes(cursor));

    private static bool TryDecode(string value, [NotNullWhen(true)] out PageCursor? cursor)
    {
        cursor = null;
        try
        {
            cursor = JsonSerializer.Deserialize<PageCursor>(WebEncoders.Base64UrlDecode(value));
        }
        catch (FormatException)
        {
            return false;
        }
        catch (JsonException)
        {
            return false;
        }

        return cursor is { Sort: not null };
    }
}

/// <summary>What a cursor remembers: the query it belongs to and the last user's sort key.</summary>
internal sealed record PageCursor(string Sort, string? Name, string? LastName, int LastId);
