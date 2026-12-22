



using Server.Shared.Model;

namespace Server.Features.Auth.Service
{
    public interface ISessionService
    {
        Task<Session?> GetActiveSession(Guid sessionId);
        Task<Session> AddSession(Guid userId);
        Task<Session?> DeleteSessionById(Guid sessionId);
        Task<int> DeleteExpiredSessions();
    }
}
