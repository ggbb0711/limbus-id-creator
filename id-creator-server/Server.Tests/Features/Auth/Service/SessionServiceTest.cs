using Moq;
using Server.Features.Auth.Repository;
using Server.Features.Auth.Service;
using Server.Shared.Model;
using Server.Tests.Shared;

namespace Server.Tests.Features.Auth.Service
{
    public class SessionServiceTest
    {
        private static readonly DateTime Now = new(2026, 12, 22, 3, 0, 0, DateTimeKind.Utc);
        private readonly Mock<ISessionRepository> _repository = new();

        private SessionService CreateService(int sessionDays = 14) =>
            new(_repository.Object, EnvironmentVariablesTestHelper.Create(sessionExpiredDay: sessionDays), new FixedClock(Now));

        private Session StoredSession(DateTime expiresAt, bool userActive = true)
        {
            var session = new Session { Id = Guid.NewGuid(), ExpiresAt = expiresAt, User = new Server.Shared.Model.User { IsActive = userActive } };
            _repository.Setup(r => r.GetByIdAsync(session.Id)).ReturnsAsync(session);
            return session;
        }

        [Fact]
        public async Task GetActiveSession_ReturnsTheSession_BeforeItExpires()
        {
            var session = StoredSession(Now.AddSeconds(1));

            Assert.Same(session, await CreateService().GetActiveSession(session.Id));
        }

        [Theory]
        [InlineData(0, true)]
        [InlineData(-60, true)]
        [InlineData(60, false)]
        public async Task GetActiveSession_ReturnsNull_WhenExpiredOrTheUserIsInactive(int secondsLeft, bool userActive)
        {
            var session = StoredSession(Now.AddSeconds(secondsLeft), userActive);

            Assert.Null(await CreateService().GetActiveSession(session.Id));
        }

        [Fact]
        public async Task GetActiveSession_ReturnsNull_WhenMissing()
        {
            Assert.Null(await CreateService().GetActiveSession(Guid.NewGuid()));
        }

        [Fact]
        public async Task AddSession_ExpiresAfterTheConfiguredDays_InUtc()
        {
            var userId = Guid.NewGuid();
            _repository.Setup(r => r.AddAsync(It.IsAny<Session>())).ReturnsAsync((Session s) => s);

            var result = await CreateService(sessionDays: 7).AddSession(userId);

            Assert.NotEqual(Guid.Empty, result.Id);
            Assert.Equal(userId, result.UserId);
            Assert.Equal(Now.AddDays(7), result.ExpiresAt);
            Assert.Equal(DateTimeKind.Utc, result.ExpiresAt.Kind);
            _repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task DeleteSessionById_RemovesAndReturnsSession_WhenFound()
        {
            var session = StoredSession(Now.AddDays(1));

            var result = await CreateService().DeleteSessionById(session.Id);

            Assert.Same(session, result);
            _repository.Verify(r => r.RemoveAsync(session), Times.Once);
        }

        [Fact]
        public async Task DeleteSessionById_ReturnsNull_WhenNotFound()
        {
            Assert.Null(await CreateService().DeleteSessionById(Guid.NewGuid()));
            _repository.Verify(r => r.RemoveAsync(It.IsAny<Session>()), Times.Never);
        }

        [Fact]
        public async Task DeleteExpiredSessions_DeletesSessionsExpiredByNow()
        {
            _repository.Setup(r => r.DeleteExpiredSessions(Now)).ReturnsAsync(3);

            Assert.Equal(3, await CreateService().DeleteExpiredSessions());
        }
    }
}
