using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Shared.Database
{
    public class TimestampInterceptorTest
    {
        private static readonly DateTime Start = new(2026, 12, 22, 3, 0, 0, DateTimeKind.Utc);
        private readonly FixedClock _clock = new(Start);

        [Fact]
        public async Task Add_SetsCreatedAndUpdatedToNowInUtc()
        {
            var db = MockDatabase.CreateDbConnection(_clock);
            var tag = new Tag { PostId = Guid.NewGuid(), TagName = "a" };

            db.Tags.Add(tag);
            await db.SaveChangesAsync();

            Assert.Equal(Start, tag.CreatedAt);
            Assert.Equal(Start, tag.UpdatedAt);
            Assert.Equal(DateTimeKind.Utc, tag.CreatedAt.Kind);
        }

        [Fact]
        public async Task Add_KeepsATimeThatWasSetOnPurpose()
        {
            var db = MockDatabase.CreateDbConnection(_clock);
            var earlier = Start.AddDays(-3);
            var image = new ImageObj { CreatedAt = earlier };

            db.ImageObjs.Add(image);
            await db.SaveChangesAsync();

            Assert.Equal(earlier, image.CreatedAt);
            Assert.Equal(earlier, image.UpdatedAt);
        }

        [Fact]
        public async Task Modify_MovesOnlyUpdatedAt()
        {
            var db = MockDatabase.CreateDbConnection(_clock);
            var tag = new Tag { PostId = Guid.NewGuid(), TagName = "a" };
            db.Tags.Add(tag);
            await db.SaveChangesAsync();

            _clock.UtcNow = Start.AddHours(2);
            tag.TagName = "b";
            await db.SaveChangesAsync();

            Assert.Equal(Start, tag.CreatedAt);
            Assert.Equal(Start.AddHours(2), tag.UpdatedAt);
        }

        [Fact]
        public async Task Modify_NeverOverwritesCreatedAt_WhenADetachedCopyIsSaved()
        {
            var db = MockDatabase.CreateDbConnection(_clock);
            var tag = new Tag { PostId = Guid.NewGuid(), TagName = "a" };
            db.Tags.Add(tag);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            _clock.UtcNow = Start.AddHours(1);
            db.Tags.Update(new Tag { Id = tag.Id, PostId = tag.PostId, TagName = "b" });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var stored = await db.Tags.FindAsync(tag.Id);
            Assert.Equal(Start, stored!.CreatedAt);
            Assert.Equal(Start.AddHours(1), stored.UpdatedAt);
            Assert.Equal("b", stored.TagName);
        }

        [Fact]
        public async Task Unchanged_KeepsItsTimes()
        {
            var db = MockDatabase.CreateDbConnection(_clock);
            var tag = new Tag { PostId = Guid.NewGuid(), TagName = "a" };
            db.Tags.Add(tag);
            await db.SaveChangesAsync();

            _clock.UtcNow = Start.AddHours(1);
            await db.SaveChangesAsync();

            Assert.Equal(Start, tag.UpdatedAt);
        }
    }
}
