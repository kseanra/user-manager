using user_manager.Models;

namespace user_manager.Repositories;

public interface IUserRepository
{
    IEnumerable<User> GetAllUsers(int[] ids = null);
    User? GetUserById(int id);
    void AddUser(User user);
    /// <summary>Deletes the user. Returns false when no user has that id.</summary>
    bool DeleteUser(int id);
    void UpdateUser(User user);
}