

using Server.Features.Auth.Repository;
using Server.Shared.Config;
using Server.Shared.Http;
using Server.Shared.Model;

namespace Server.Features.Auth.Service
{
    public class SessionService(ISessionRepository sessionRepository, EnvironmentVariables env, TimeProvider clock) : ISessionService
    {
        private DateTime Now => clock.GetUtcNow().UtcDateTime;

        public async Task<Session?> GetActiveSession(Guid sessionId)
        {
            var session = await sessionRepository.GetByIdAsync(sessionId);
            return session != null && session.ExpiresAt > Now && session.User.IsActive ? session : null;
        }

        public async Task<Session> AddSession(Guid userId)
        {
            var newSession = new Session()
            {
                Id = Guid.NewGuid(),
                ExpiresAt = Now.AddDays(env.SessionExpiredDay),
                UserId = userId,
            };
            newSession = await sessionRepository.AddAsync(newSession);
            await sessionRepository.SaveChangeAsync();
            return newSession;
        }

        public async Task<Session?> DeleteSessionById(Guid sessionId)
        {
            var deleteSession = await sessionRepository.GetByIdAsync(sessionId);
            if (deleteSession == null) return null;
            await sessionRepository.RemoveAsync(deleteSession);
            return deleteSession;
        }

        public Task<int> DeleteExpiredSessions() => sessionRepository.DeleteExpiredSessions(Now);
    }
}
