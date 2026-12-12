using user_manager.Models;

namespace user_manager.Repositories;

public interface IUserRepository
{
    IEnumerable<User> GetAllUsers(int[] ids = null);
    User? GetUserById(int id);
    void AddUser(User user);
    void DeleteUser(int id);
    /// <summary>Renames the user. Returns the updated user, or null when no user has that id.</summary>
    User? UpdateUser(int id, string name);
}