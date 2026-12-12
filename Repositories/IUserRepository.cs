using user_manager.Models;

namespace user_manager.Repositories;

public interface IUserRepository
{
    IEnumerable<User> GetAllUsers(int[] ids = null);
    User? GetUserById(int id);
    void AddUser(User user);
    void DeleteUser(int id);

    /// <summary>The old unconditional update, still used by the React app. Bumps the version.</summary>
    void UpdateUser(User user);

    /// <summary>
    /// Renames a user only if <paramref name="versionMatches"/> accepts its current version. The
    /// check and the write happen under one lock, so two callers with the same version can't
    /// both succeed.
    /// </summary>
    UpdateOutcome TryUpdateName(int id, string name, Func<long, bool> versionMatches, out User? updated);
}

public enum UpdateOutcome
{
    Updated,
    NotFound,
    VersionMismatch,
}
