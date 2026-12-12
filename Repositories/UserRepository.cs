using user_manager.Models;

namespace user_manager.Repositories;

/// <summary>
/// In-memory users. It is a singleton shared by parallel requests, so every method takes the
/// same lock, and callers get copies: nobody can change (or read half-changed) stored users
/// outside the lock.
/// </summary>
public class UserRepository : IUserRepository
{
    private readonly object _gate = new();
    private readonly List<User> _users = new();

    public UserRepository()
    {
        // Initialize with 5 sample users
        _users.AddRange(new[]
        {
            new User { Id = 1, Name = "John Smith" },
            new User { Id = 2, Name = "Sarah Johnson" },
            new User { Id = 3, Name = "Mike Davis" },
            new User { Id = 4, Name = "Lisa Wilson" },
            new User { Id = 5, Name = "David Brown" }
        });
    }

    public IEnumerable<User> GetAllUsers(int[] ids = null)
    {
        lock (_gate)
        {
            var users = ids == null || ids.Length == 0 ? _users : _users.Where(u => ids.Contains(u.Id));
            return users.Select(Copy).ToList();
        }
    }

    public User? GetUserById(int id)
    {
        lock (_gate)
        {
            var user = Find(id);
            return user is null ? null : Copy(user);
        }
    }

    public void AddUser(User user)
    {
        lock (_gate)
        {
            user.Id = _users.Count == 0 ? 1 : _users.Max(u => u.Id) + 1;
            user.Version = 1;
            _users.Add(Copy(user));
        }
    }

    public void DeleteUser(int id)
    {
        lock (_gate)
        {
            var user = Find(id);
            if (user != null)
            {
                _users.Remove(user);
            }
        }
    }

    public void UpdateUser(User user)
    {
        lock (_gate)
        {
            var existingUser = Find(user.Id);
            if (existingUser != null)
            {
                existingUser.Name = user.Name;
                existingUser.Version++;
            }
        }
    }

    public UpdateOutcome TryUpdateName(int id, string name, Func<long, bool> versionMatches, out User? updated)
    {
        lock (_gate)
        {
            updated = null;
            var user = Find(id);
            if (user is null) return UpdateOutcome.NotFound;
            if (!versionMatches(user.Version)) return UpdateOutcome.VersionMismatch;

            user.Name = name;
            user.Version++;
            updated = Copy(user);
            return UpdateOutcome.Updated;
        }
    }

    // Callers must hold _gate.
    private User? Find(int id) => _users.FirstOrDefault(u => u.Id == id);

    private static User Copy(User user) => new() { Id = user.Id, Name = user.Name, Version = user.Version };
}
