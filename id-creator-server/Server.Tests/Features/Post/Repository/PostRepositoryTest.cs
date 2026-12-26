using Server.Features.Post.Enum;
using Server.Features.Post.Repository;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.Post.Repository
{
    public class PostRepositoryTest
    {
        [Fact]
        public async Task GetPostCount_CountsOnlyActiveNonRemovedPosts_MatchingTitleAndUserId()
        {
            var db = MockDatabase.CreateDbConnection();
            var targetUserId = Guid.NewGuid();

            var matching = new PostModel { Title = "Ishmael Reforged", UserId = targetUserId, IsActive = true, IsRemoved = false };
            var wrongTitle = new PostModel { Title = "Something Else", UserId = targetUserId, IsActive = true, IsRemoved = false };
            var wrongUser = new PostModel { Title = "Ishmael Reforged", UserId = Guid.NewGuid(), IsActive = true, IsRemoved = false };
            var removed = new PostModel { Title = "Ishmael Reforged", UserId = targetUserId, IsActive = true, IsRemoved = true };
            var inactive = new PostModel { Title = "Ishmael Reforged", UserId = targetUserId, IsActive = false, IsRemoved = false };

            db.Posts.AddRange(matching, wrongTitle, wrongUser, removed, inactive);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostRepository(db);
            var result = repository.GetPostCount(new SearchPostOption { Title = "Ishmael", UserId = targetUserId });

            Assert.Equal(1, result);
        }

        [Fact]
        public async Task GetPostCount_ExcludesPostsInExcludeIds()
        {
            var db = MockDatabase.CreateDbConnection();
            var excluded = new PostModel { Title = "Excluded", IsActive = true, IsRemoved = false };
            var kept = new PostModel { Title = "Kept", IsActive = true, IsRemoved = false };
            db.Posts.AddRange(excluded, kept);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostRepository(db);
            var result = repository.GetPostCount(new SearchPostOption { Title = "", ExcludeIds = [excluded.Id] });

            Assert.Equal(1, result);
        }

        [Theory]
        [InlineData("")]
        [InlineData(null)]
        public async Task GetPostCount_CountsAllActivePosts_WhenTitleIsEmptyOrNull(string? title)
        {
            var db = MockDatabase.CreateDbConnection();
            db.Posts.AddRange(
                new PostModel { Title = "First", IsActive = true, IsRemoved = false },
                new PostModel { Title = "Second", IsActive = true, IsRemoved = false },
                new PostModel { Title = "Removed", IsActive = true, IsRemoved = true });
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostRepository(db);
            var result = repository.GetPostCount(new SearchPostOption { Title = title! });

            Assert.Equal(2, result);
        }

        [Fact]
        public async Task GetPostIdsWithCards_ReturnsEachRequestedPostThatHasCardsOnce()
        {
            var db = MockDatabase.CreateDbConnection();
            var withCards = new PostModel { Id = Guid.NewGuid(), Title = "With" };
            var withoutCards = new PostModel { Id = Guid.NewGuid(), Title = "Without" };
            var notRequested = new PostModel { Id = Guid.NewGuid(), Title = "Other" };
            db.Posts.AddRange(withCards, withoutCards, notRequested);
            db.PostCards.AddRange(
                new PostCard { Id = Guid.NewGuid(), PostId = withCards.Id },
                new PostCard { Id = Guid.NewGuid(), PostId = withCards.Id },
                new PostCard { Id = Guid.NewGuid(), PostId = notRequested.Id });
            await db.SaveChangesAsync();

            var repo = new PostRepository(db);

            var ids = await repo.GetPostIdsWithCards([withCards.Id, withoutCards.Id]);

            Assert.Equal([withCards.Id], ids);
        }

        [Fact]
        public async Task GetWithCards_LoadsTheAuthorSlidesTagsAndCards()
        {
            var db = MockDatabase.CreateDbConnection();
            var preview = new ImageObj { SourceUrl = "preview" };
            var card = new PostCard { Images = [new PostCardImage { Image = preview }] };
            var post = new PostModel
            {
                Title = "Post",
                User = new Server.Shared.Model.User { UserName = "Author", UserIcon = new ImageObj { SourceUrl = "icon" } },
                Slides = [new PostSlide { Card = card, PageId = Guid.NewGuid(), Image = preview }],
                Tags = [new Tag { TagName = "Identity" }],
                Cards = [card],
            };
            db.Posts.Add(post);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var loaded = await new PostRepository(db).GetWithCards(post.Id);

            Assert.Equal("icon", loaded!.User.UserIcon.Url);
            Assert.Equal("preview", Assert.Single(loaded.Slides).Image.Url);
            Assert.Equal("Identity", Assert.Single(loaded.Tags).TagName);
            Assert.Single(Assert.Single(loaded.Cards).Images);
        }

        private static PostModel Seeded(ServerDbContext db, Guid userId, Guid saveId, string code, bool removed = false)
        {
            var post = new PostModel
            {
                Title = code,
                Code = code,
                UserId = userId,
                IsRemoved = removed,
                User = new Server.Shared.Model.User { Id = userId, UserIcon = new ImageObj { SourceUrl = "icon" } },
                Cards = [new PostCard { SaveId = saveId }],
            };
            if (db.Users.Local.Any(u => u.Id == userId)) post.User = db.Users.Local.First(u => u.Id == userId);
            db.Posts.Add(post);
            return post;
        }

        [Fact]
        public async Task GetByCode_FindsThePostWithThatCode()
        {
            var db = MockDatabase.CreateDbConnection();
            var userId = Guid.NewGuid();
            Seeded(db, userId, Guid.NewGuid(), "other00000");
            var share = Seeded(db, userId, Guid.NewGuid(), "share00000");
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var repository = new PostRepository(db);

            Assert.Equal(share.Id, (await repository.GetByCode("share00000"))!.Id);
            Assert.Null(await repository.GetByCode("missing000"));
        }
    }
}
