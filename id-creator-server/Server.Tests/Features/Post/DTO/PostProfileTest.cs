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

        private static List<PostImage> Slides(params ImageObj[] images) =>
            [.. images.Select((image, position) => new PostImage { Position = position, ImageObjId = image.Id, Image = image })];

        private static PostCard CardShowing(ImageObj preview, int position = 0) =>
            new() { Id = Guid.NewGuid(), Position = position, PreviewId = preview.Id, Preview = preview };

        [Fact]
        public void PostResponse_ListsImagesInSlideOrder()
        {
            var first = Image("first");
            var second = Image("second");
            var post = new PostModel { Images = [.. Slides(first, second).OrderByDescending(i => i.Position)] };

            Assert.Equal(["first", "second"], _mapper.Map<PostResponseDTO>(post).ImagesAttach);
        }

        [Fact]
        public void PostCardResponse_IncludesCardIdAndPreviewUrl()
        {
            var card = CardShowing(Image("img"));

            var response = _mapper.Map<PostCardResponseDTO>(card);

            Assert.Equal(card.Id, response.Id);
            Assert.Equal("img", response.ImageUrl);
        }

        [Fact]
        public void PostResponse_PairsEachSlideWithTheCardShowingThatImage()
        {
            var a = Image("a");
            var b = Image("b");
            var cardB = CardShowing(b, 0);
            var cardA = CardShowing(a, 1);
            var post = new PostModel { Images = Slides(a, Image("plain"), b), Cards = [cardB, cardA] };

            var response = _mapper.Map<PostResponseDTO>(post);

            Assert.Equal(["a", "plain", "b"], response.Slides.Select(s => s.ImageUrl));
            Assert.Equal(cardA.Id, response.Slides[0].Card!.Id);
            Assert.Null(response.Slides[1].Card);
            Assert.Equal(cardB.Id, response.Slides[2].Card!.Id);
            Assert.True(response.HasCards);
        }

        [Fact]
        public void PostResponse_UsesEachCardOnce_WhenAnImageRepeats()
        {
            var shared = Image("x");
            var first = CardShowing(shared, 0);
            var second = CardShowing(shared, 1);
            var post = new PostModel { Images = Slides(shared, shared, shared), Cards = [second, first] };

            var slides = _mapper.Map<PostResponseDTO>(post).Slides;

            Assert.Equal(first.Id, slides[0].Card!.Id);
            Assert.Equal(second.Id, slides[1].Card!.Id);
            Assert.Null(slides[2].Card);
        }

        [Fact]
        public void PostResponse_DropsCardsWhoseImageIsNotShown()
        {
            var post = new PostModel { Images = Slides(Image("a")), Cards = [CardShowing(Image("gone"))] };

            Assert.Null(Assert.Single(_mapper.Map<PostResponseDTO>(post).Slides).Card);
        }

        [Fact]
        public void PostResponse_HasNoSlides_WhenThereAreNoImages()
        {
            var post = new PostModel { Cards = [CardShowing(Image("a"))] };

            Assert.Empty(_mapper.Map<PostResponseDTO>(post).Slides);
        }

        [Fact]
        public void PostResponse_HasNoCards_WhenThePostHasOnlyImages()
        {
            var response = _mapper.Map<PostResponseDTO>(new PostModel { Images = Slides(Image("a")) });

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
