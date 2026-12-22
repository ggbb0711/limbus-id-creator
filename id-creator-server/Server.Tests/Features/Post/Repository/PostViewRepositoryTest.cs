using Server.Features.Post.Repository;
using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Post.Repository
{
    public class PostViewRepositoryTest
    {
        [Fact]
        public async Task GetViewCount_CountsOnlyViewsForTheRequestedPost()
        {
            var db = MockDatabase.CreateDbConnection();
            var targetPostId = Guid.NewGuid();
            var otherPostId = Guid.NewGuid();

            db.PostViews.AddRange(
                new PostView { PostId = targetPostId, UserId = Guid.NewGuid() },
                new PostView { PostId = targetPostId, UserId = Guid.NewGuid() },
                new PostView { PostId = targetPostId, UserId = null },
                new PostView { PostId = otherPostId, UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostViewRepository(db);
            var result = repository.GetViewCount(targetPostId);

            Assert.Equal(3, result);
        }

        [Fact]
        public async Task GetViewCounts_CountsViewsPerRequestedPost_AndOmitsPostsWithoutViews()
        {
            var db = MockDatabase.CreateDbConnection();
            var firstPostId = Guid.NewGuid();
            var secondPostId = Guid.NewGuid();
            var noViewsPostId = Guid.NewGuid();
            var otherPostId = Guid.NewGuid();

            db.PostViews.AddRange(
                new PostView { PostId = firstPostId, UserId = Guid.NewGuid() },
                new PostView { PostId = firstPostId, UserId = null },
                new PostView { PostId = secondPostId, UserId = Guid.NewGuid() },
                new PostView { PostId = otherPostId, UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostViewRepository(db);
            var result = await repository.GetViewCounts([firstPostId, secondPostId, noViewsPostId]);

            Assert.Equal(2, result.Count);
            Assert.Equal(2, result[firstPostId]);
            Assert.Equal(1, result[secondPostId]);
            Assert.False(result.ContainsKey(noViewsPostId));
            Assert.False(result.ContainsKey(otherPostId));
        }

        [Fact]
        public async Task GetViewCounts_ReturnsEmpty_WhenNoPostIdsGiven()
        {
            var db = MockDatabase.CreateDbConnection();
            db.PostViews.Add(new PostView { PostId = Guid.NewGuid(), UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();

            var repository = new PostViewRepository(db);
            var result = await repository.GetViewCounts([]);

            Assert.Empty(result);
        }
    }
}
