using Server.Features.Auth.Repository;
using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Auth.Repository
{
    public class SessionRepositoryTest
    {
        [Fact]
        public async Task DeleteExpiredSessions_RemovesSessionsExpiredByNow()
        {
            var db = MockDatabase.CreateDbConnection();
            var now = new DateTime(2026, 12, 22, 3, 0, 0, DateTimeKind.Utc);
            var expired1 = new Session { Id = Guid.NewGuid(), UserId = Guid.NewGuid(), ExpiresAt = now.AddDays(-1) };
            var expired2 = new Session { Id = Guid.NewGuid(), UserId = Guid.NewGuid(), ExpiresAt = now };
            var active = new Session { Id = Guid.NewGuid(), UserId = Guid.NewGuid(), ExpiresAt = now.AddSeconds(1) };

            db.Sessions.AddRange(expired1, expired2, active);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new SessionRepository(db);
            var deleted = await repository.DeleteExpiredSessions(now);

            Assert.Equal(2, deleted);

            Assert.Null(await db.Sessions.FindAsync(expired1.Id));
            Assert.Null(await db.Sessions.FindAsync(expired2.Id));
            Assert.NotNull(await db.Sessions.FindAsync(active.Id));
        }

        [Fact]
        public async Task GetByIdAsync_LoadsTheUserAndTheirIcon()
        {
            var db = MockDatabase.CreateDbConnection();
            var session = new Session { User = new Server.Shared.Model.User { UserName = "Author", UserIcon = new ImageObj { SourceUrl = "icon" } } };
            db.Sessions.Add(session);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var loaded = await new SessionRepository(db).GetByIdAsync(session.Id);

            Assert.Equal("icon", loaded!.User.UserIcon.Url);
        }
    }
}
