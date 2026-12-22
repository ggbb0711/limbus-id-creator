using Server.Features.Comment.Repository;
using Server.Tests.Features.SaveInfo;
using CommentModel = Server.Shared.Model.Comment;

namespace Server.Tests.Features.Comment.Repository
{
    public class CommentRepositoryTest
    {
        [Fact]
        public async Task GetCommentCount_CountsOnlyCommentsForTheRequestedPost()
        {
            var db = MockDatabase.CreateDbConnection();
            var targetPostId = Guid.NewGuid();
            var otherPostId = Guid.NewGuid();

            db.Comments.AddRange(
                new CommentModel { PostId = targetPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = targetPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = targetPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = otherPostId, UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new CommentRepository(db);
            var result = repository.GetCommentCount(targetPostId);

            Assert.Equal(3, result);
        }

        [Fact]
        public async Task GetCommentCounts_CountsCommentsPerRequestedPost_AndOmitsPostsWithoutComments()
        {
            var db = MockDatabase.CreateDbConnection();
            var firstPostId = Guid.NewGuid();
            var secondPostId = Guid.NewGuid();
            var noCommentsPostId = Guid.NewGuid();
            var otherPostId = Guid.NewGuid();

            db.Comments.AddRange(
                new CommentModel { PostId = firstPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = firstPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = firstPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = secondPostId, UserId = Guid.NewGuid() },
                new CommentModel { PostId = otherPostId, UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new CommentRepository(db);
            var result = await repository.GetCommentCounts([firstPostId, secondPostId, noCommentsPostId]);

            Assert.Equal(2, result.Count);
            Assert.Equal(3, result[firstPostId]);
            Assert.Equal(1, result[secondPostId]);
            Assert.False(result.ContainsKey(noCommentsPostId));
            Assert.False(result.ContainsKey(otherPostId));
        }

        [Fact]
        public async Task GetCommentCounts_ReturnsEmpty_WhenNoPostIdsGiven()
        {
            var db = MockDatabase.CreateDbConnection();
            db.Comments.Add(new CommentModel { PostId = Guid.NewGuid(), UserId = Guid.NewGuid() });
            await db.SaveChangesAsync();

            var repository = new CommentRepository(db);
            var result = await repository.GetCommentCounts([]);

            Assert.Empty(result);
        }

        [Fact]
        public async Task GetByIdAsync_LoadsTheAuthorAndTheirIcon()
        {
            var db = MockDatabase.CreateDbConnection();
            var comment = new CommentModel
            {
                PostId = Guid.NewGuid(),
                User = new Server.Shared.Model.User { UserName = "Author", UserIcon = new Server.Shared.Model.ImageObj { SourceUrl = "icon" } },
            };
            db.Comments.Add(comment);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var loaded = await new CommentRepository(db).GetByIdAsync(comment.Id);

            Assert.Equal("Author", loaded!.User.UserName);
            Assert.Equal("icon", loaded.User.UserIcon.Url);
        }
    }
}
