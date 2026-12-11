using Microsoft.EntityFrameworkCore;
using Moq;
using Server.Features.Comment.Repository;
using Server.Features.Post.Repository;
using Server.Features.Post.Service;
using Server.Shared.Database;
using Server.Shared.Model;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.Post.Service
{
    public class PostServiceUpdateTest
    {
        private readonly string _databaseName = Guid.NewGuid().ToString();

        private ServerDbContext CreateDb() => new(new DbContextOptionsBuilder<ServerDbContext>()
            .UseInMemoryDatabase(_databaseName)
            .Options);

        private static PostService CreateService(ServerDbContext db) => new(new PostRepository(db), new Mock<ICommentRepository>().Object);

        private static PostCard Card(string url)
        {
            return new() { Kind = PostCardKind.Identity, Preview = new ImageObj { SourceUrl = url }, SaveId = Guid.NewGuid() };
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
                Tags = [new Tag { TagName = "Identity" }, new Tag { TagName = "old" }],
                Cards = [Card("a"), Card("b"), Card("c")],
            };
            post.Images = [.. post.Cards.Select((card, position) => new PostImage { Position = position, Image = card.Preview! })];
            post.Cards.ElementAt(1).Position = 1;
            post.Cards.ElementAt(2).Position = 2;
            db.Post.Add(post);
            await db.SaveChangesAsync();
            return post.Id;
        }

        private async Task<PostModel> Load(ServerDbContext db, Guid id) =>
            await db.Post.Include(p => p.Cards).Include(p => p.Tags).SingleAsync(p => p.Id == id);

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
            Assert.NotNull(saved.Updated);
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
            Assert.Equal(3, await check.PostCard.CountAsync());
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
            Assert.Equal(3, await check.ImageObjs.CountAsync());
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
