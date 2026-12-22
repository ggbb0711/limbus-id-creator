using Microsoft.EntityFrameworkCore;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.Auth.Repository
{
    public class SessionRepository(ServerDbContext ctx) : Repository<Session>(ctx), ISessionRepository
    {
        protected override IQueryable<Session> Query => Set.Include(s => s.User).ThenInclude(u => u.UserIcon);

        public async Task<int> DeleteExpiredSessions(DateTime now)
        {
            var expired = await _ctx.Sessions.Where(session => session.ExpiresAt <= now).ToListAsync();
            _ctx.Sessions.RemoveRange(expired);
            await _ctx.SaveChangesAsync();
            return expired.Count;
        }
    }
}
