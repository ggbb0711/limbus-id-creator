using Server.Features.SaveInfo.Enum;
using Microsoft.EntityFrameworkCore;
using Moq;
using Server.Features.Comment.Repository;
using Server.Features.Post.Repository;
using Server.Features.Post.Service;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Tests.Shared;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.Post.Service
{
    public class PostServiceUpdateTest
    {
        private readonly string _databaseName = Guid.NewGuid().ToString();

        private ServerDbContext CreateDb() => new(new DbContextOptionsBuilder<ServerDbContext>()
            .UseInMemoryDatabase(_databaseName)
            .Options);

        private static readonly DateTime Now = new(2026, 12, 22, 3, 0, 0, DateTimeKind.Utc);

        private static PostService CreateService(ServerDbContext db) => new(new PostRepository(db), new Mock<ICommentRepository>().Object, new FixedClock(Now));

        private static PostCard Card(string url)
        {
            return new() { Type = SaveType.Identity, Preview = new ImageObj { SourceUrl = url }, SaveId = Guid.NewGuid() };
        }

        private static List<string> ImageUrls(PostModel post) => [.. post.Images.OrderBy(i => i.Position).Select(i => i.Image.Url)];

        private static Dictionary<string, PostCard> ByPreview(PostModel post) => post.Cards.ToDictionary(c => c.Preview!.Url);

        private async Task<Guid> SeedPost()
        {
            using var db = CreateDb();
            var post = new PostModel
            {
                Title = "Original title",
                Description = "Old",
                User = new Server.Shared.Model.User { UserIcon = new ImageObj { SourceUrl = "icon" } },
                Tags = [new Tag { TagName = "Identity" }, new Tag { TagName = "old" }],
                Cards = [Card("a"), Card("b"), Card("c")],
            };
            post.Images = [.. post.Cards.Select((card, position) => new PostImage { Position = position, Image = card.Preview! })];
            post.Cards.ElementAt(1).Position = 1;
            post.Cards.ElementAt(2).Position = 2;
            db.Posts.Add(post);
            await db.SaveChangesAsync();
            return post.Id;
        }

        private static async Task<PostModel> Load(ServerDbContext db, Guid id) =>
            (await new PostRepository(db).GetWithCards(id))!;

        [Fact]
        public async Task UpdatePost_UpdatesDescriptionTagsAndUpdatedButNotTitle()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                await CreateService(db).UpdatePost(post, "New", ["Identity", "new"], [.. post.Cards.OrderBy(c => c.Position)]);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal("Original title", saved.Title);
            Assert.Equal("New", saved.Description);
            Assert.Equal(Now, saved.EditedAt);
            Assert.Equal(["Identity", "new"], saved.Tags.Select(t => t.TagName).Order());
        }

        [Fact]
        public async Task UpdatePost_KeepsReordersAddsAndRemovesCards()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                var byUrl = ByPreview(post);
                await CreateService(db).UpdatePost(post, "", [], [byUrl["c"], Card("new"), byUrl["a"]]);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal(["c", "new", "a"], saved.Cards.OrderBy(c => c.Position).Select(c => c.Preview!.Url));
            Assert.Equal([0, 1, 2], saved.Cards.OrderBy(c => c.Position).Select(c => c.Position));
            Assert.Equal(3, await check.PostCards.CountAsync());
        }

        [Fact]
        public async Task UpdatePost_PointsSlidesAtTheCardPreviewsInOrder_AndDropsTheTail()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                var byUrl = ByPreview(post);
                await CreateService(db).UpdatePost(post, "", [], [byUrl["c"], byUrl["a"]]);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal(["c", "a"], ImageUrls(saved));
            Assert.Equal(2, await check.PostImages.CountAsync());
            Assert.Equal(3, await check.ImageObjs.CountAsync(i => i.SourceUrl != "icon"));
        }

        [Fact]
        public async Task UpdatePost_AddsImageRows_WhenCardsAreAdded()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                await CreateService(db).UpdatePost(post, "", [], [.. post.Cards.OrderBy(c => c.Position), Card("d")]);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal(["a", "b", "c", "d"], ImageUrls(saved));
        }

        [Fact]
        public async Task RemovePost_SoftDeletesThePost()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                await CreateService(db).RemovePost(await Load(db, id));
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.True(saved.IsRemoved);
            Assert.True(saved.IsHidden());
            Assert.Equal(3, saved.Cards.Count);
        }
    }
}
