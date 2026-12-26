using Server.Features.SaveInfo.Enum;
using Microsoft.EntityFrameworkCore;
using Moq;
using Server.Features.Comment.Repository;
using Server.Features.Post.Repository;
using Server.Features.Post.Service;
using Server.Shared.Database;
using Server.Shared.Exception;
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

        private static PostCard Card(params string[] urls)
        {
            var card = new PostCard { Type = SaveType.Identity, SaveId = Guid.NewGuid() };
            card.Slides = [.. urls.Select((url, position) => new PostSlide { Card = card, PageId = Guid.NewGuid(), Position = position, Image = new ImageObj { SourceUrl = url } })];
            return card;
        }

        private static List<string> SlideUrls(PostModel post) => [.. post.Slides.OrderBy(s => s.Position).Select(s => s.Image.Url)];

        private static Dictionary<string, PostCard> ByFirstSlide(PostModel post) =>
            post.Cards.ToDictionary(c => post.Slides.Where(s => s.PostCardId == c.Id).OrderBy(s => s.Position).First().Image.Url);

        private static List<PostCard> InSlideOrder(PostModel post) =>
            [.. post.Slides.OrderBy(s => s.Position).Select(s => post.Cards.First(c => c.Id == s.PostCardId)).Distinct()];

        private async Task<Guid> SeedPost()
        {
            using var db = CreateDb();
            var post = new PostModel
            {
                Title = "Original title",
                Description = "Old",
                User = new Server.Shared.Model.User { UserIcon = new ImageObj { SourceUrl = "icon" } },
                Tags = [new Tag { TagName = "Identity" }, new Tag { TagName = "old" }],
                Cards = [Card("a"), Card("b", "b2"), Card("c")],
            };
            var position = 0;
            foreach (var slide in post.Cards.SelectMany(card => card.Slides).ToList())
            {
                slide.Position = position++;
                post.Slides.Add(slide);
            }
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
                await CreateService(db).UpdatePost(post, "New", ["Identity", "new"], InSlideOrder(post), null);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal("Original title", saved.Title);
            Assert.Equal("New", saved.Description);
            Assert.Equal(Now, saved.EditedAt);
            Assert.Equal(["Identity", "new"], saved.Tags.Select(t => t.TagName).Order());
        }

        [Fact]
        public async Task UpdatePost_KeepsReordersAddsAndRemovesCards_WithTheirSlides()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                var byUrl = ByFirstSlide(post);
                await CreateService(db).UpdatePost(post, "", [], [byUrl["c"], Card("new"), byUrl["b"]], null);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal(["c", "new", "b", "b2"], SlideUrls(saved));
            Assert.Equal([0, 1, 2, 3], saved.Slides.OrderBy(s => s.Position).Select(s => s.Position));
            Assert.Equal(3, await check.PostCards.CountAsync());
            Assert.Equal(4, await check.PostSlides.CountAsync());
        }

        [Fact]
        public async Task UpdatePost_ThrowsBadRequest_WhenTheCardsHaveMoreThanSixteenSlides()
        {
            var id = await SeedPost();
            using var db = CreateDb();
            var post = await Load(db, id);

            var error = await Assert.ThrowsAsync<BadRequestException>(() => CreateService(db).UpdatePost(post, "", [],
                [.. InSlideOrder(post), Card([.. Enumerable.Range(0, 13).Select(i => $"extra{i}")])], null));
            Assert.Equal(ApiErrors.PostTooManySlides.Code, error.ErrorCode);
        }

        [Fact]
        public async Task UpdatePost_WithSlides_OrdersThemAndDropsTheSlidesLeftOut()
        {
            var id = await SeedPost();
            using (var db = CreateDb())
            {
                var post = await Load(db, id);
                var byUrl = ByFirstSlide(post);
                var slides = post.Slides.ToDictionary(s => s.Image.Url);
                var added = Card("new");
                await CreateService(db).UpdatePost(post, "", [], [byUrl["b"], added, byUrl["c"]], [slides["b2"], added.Slides.First(), slides["c"]]);
            }

            using var check = CreateDb();
            var saved = await Load(check, id);
            Assert.Equal(["b2", "new", "c"], SlideUrls(saved));
            Assert.Equal([0, 1, 2], saved.Slides.OrderBy(s => s.Position).Select(s => s.Position));
            Assert.Equal(3, await check.PostCards.CountAsync());
            Assert.Equal(3, await check.PostSlides.CountAsync());
        }

        [Fact]
        public async Task UpdatePost_WithSlides_ThrowsBadRequest_WhenThereAreMoreThanSixteen()
        {
            var id = await SeedPost();
            using var db = CreateDb();
            var post = await Load(db, id);
            var added = Card([.. Enumerable.Range(0, 17).Select(i => $"extra{i}")]);

            var error = await Assert.ThrowsAsync<BadRequestException>(() => CreateService(db).UpdatePost(post, "", [], [added], [.. added.Slides]));
            Assert.Equal(ApiErrors.PostTooManySlides.Code, error.ErrorCode);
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
