using System.Text.Json.Serialization;

namespace user_manager.Models;

public class User
{
    public int Id { get; set; }
    public string? Name { get; set; }

    /// <summary>
    /// Changes on every write. The ETag is built from it, so it travels in the ETag header and is
    /// never read from or written to a JSON body (a client can't set it by over-posting).
    /// </summary>
    [JsonIgnore]
    public long Version { get; set; } = 1;
}
