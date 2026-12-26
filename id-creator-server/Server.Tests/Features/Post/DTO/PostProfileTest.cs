using AutoMapper;
using Server.Features.Post.DTO;
using Server.Shared.Model;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.Post.DTO
{
    public class PostProfileTest
    {
        private readonly IMapper _mapper = new MapperConfiguration(cfg => cfg.AddProfile<PostProfile>()).CreateMapper();

        private static ImageObj Image(string url) => new() { Id = Guid.NewGuid(), SourceUrl = url };

        private static PostSlide Slide(string url, int position, PostCard? card = null) =>
            new() { Id = Guid.NewGuid(), Position = position, PostCardId = card?.Id, PageId = card == null ? null : Guid.NewGuid(), Image = Image(url) };

        private static PostCard Card() => new() { Id = Guid.NewGuid(), Snapshot = """{"name":"Ishmael"}""" };

        [Fact]
        public void PostResponse_ListsImagesInSlideOrder()
        {
            var post = new PostModel { Slides = [Slide("second", 1), Slide("first", 0)] };

            Assert.Equal(["first", "second"], _mapper.Map<PostResponseDTO>(post).ImagesAttach);
        }

        [Fact]
        public void PostResponse_PairsEachSlideWithItsCardAndPage()
        {
            var cardA = Card();
            var cardB = Card();
            var slideA = Slide("a", 0, cardA);
            var post = new PostModel { Slides = [Slide("b", 2, cardB), Slide("plain", 1), slideA, Slide("a2", 3, cardA)], Cards = [cardB, cardA] };

            var response = _mapper.Map<PostResponseDTO>(post);

            Assert.Equal(["a", "plain", "b", "a2"], response.Slides.Select(s => s.ImageUrl));
            Assert.Equal([cardA.Id, cardB.Id, cardA.Id], response.Slides.Where(s => s.Card != null).Select(s => s.Card!.Id));
            Assert.Null(response.Slides[1].Card);
            Assert.Equal(slideA.PageId, response.Slides[0].PageId);
            Assert.Equal("Ishmael", response.Slides[0].Card!.Snapshot.GetProperty("name").GetString());
            Assert.True(response.HasCards);
        }

        [Fact]
        public void PostResponse_HasNoCards_WhenThePostHasOnlyImages()
        {
            var response = _mapper.Map<PostResponseDTO>(new PostModel { Slides = [Slide("a", 0)] });

            Assert.False(response.HasCards);
            Assert.Null(Assert.Single(response.Slides).Card);
        }

        [Fact]
        public void PostListItem_TakesHasCardsFromThePostIdsPassedIn()
        {
            var withCard = new PostModel { Id = Guid.NewGuid() };
            var withoutCard = new PostModel { Id = Guid.NewGuid() };
            IReadOnlyCollection<Guid> ids = [withCard.Id];

            Assert.True(_mapper.Map<PostListItemDTO>(withCard, opt => opt.Items[PostProfile.PostIdsWithCards] = ids).HasCards);
            Assert.False(_mapper.Map<PostListItemDTO>(withoutCard, opt => opt.Items[PostProfile.PostIdsWithCards] = ids).HasCards);
        }

        [Fact]
        public void PostListItem_HasNoCards_WhenNoPostIdsArePassed()
        {
            Assert.False(_mapper.Map<PostListItemDTO>(new PostModel { Id = Guid.NewGuid() }).HasCards);
        }
    }
}
