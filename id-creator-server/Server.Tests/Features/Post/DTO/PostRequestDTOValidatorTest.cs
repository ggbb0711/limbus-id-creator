using Server.Features.SaveInfo.Enum;
using Server.Features.Post;
using Server.Features.Post.DTO;
using Server.Shared.Model;

namespace Server.Tests.Features.Post.DTO
{
    public class PostRequestDTOValidatorTest
    {
        private const string SaveMessage = "Each image must come from a cloud save";
        private const string KindMessage = "Each image must be an Identity or an Ego";

        private static readonly PostRequestDTOValidator Validator = new();

        private static PostRequestDTO CreatePost(params PostCardRequestDTO[] cards) => new()
        {
            Title = "New Post",
            Cards = [.. cards],
        };

        private static PostCardRequestDTO Card(SaveType kind = SaveType.Identity) => new() { SaveId = Guid.NewGuid(), Type = kind };

        [Fact]
        public async Task Validate_Passes_WithIdentityAndEgoCards()
        {
            var result = await Validator.ValidateAsync(CreatePost(Card(), Card(SaveType.Ego)));

            Assert.True(result.IsValid, string.Join(" ", result.Errors.Select(e => e.ErrorMessage)));
        }

        [Theory]
        [InlineData(0)]
        [InlineData(9)]
        public async Task Validate_Fails_WhenCardCountOutOfRange(int count)
        {
            var cards = Enumerable.Range(0, count).Select(_ => Card()).ToArray();

            var result = await Validator.ValidateAsync(CreatePost(cards));

            Assert.False(result.IsValid);
            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.SaveCountMessage);
        }

        [Theory]
        [InlineData(16, true)]
        [InlineData(17, false)]
        public async Task Validate_AllowsAtMostSixteenSlides(int slideCount, bool valid)
        {
            var cards = Enumerable.Range(0, 3).Select(_ => Card()).ToArray();
            var post = CreatePost(cards);
            post.Slides = [.. Enumerable.Range(0, slideCount).Select(i => new PostSlideRequestDTO { SaveId = cards[i % cards.Length].SaveId, PageId = Guid.NewGuid() })];

            var result = await Validator.ValidateAsync(post);

            Assert.Equal(valid, result.IsValid);
            if (!valid) Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.SlideCountMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenAPageIsShownTwice()
        {
            var card = Card();
            var pageId = Guid.NewGuid();
            var post = CreatePost(card);
            post.Slides = [new PostSlideRequestDTO { SaveId = card.SaveId, PageId = pageId }, new PostSlideRequestDTO { SaveId = card.SaveId, PageId = pageId }];

            var result = await Validator.ValidateAsync(post);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.DuplicateSlideMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenASlideOrASaveHasNoMatch()
        {
            var shown = Card();
            var notShown = Card();
            var post = CreatePost(shown, notShown);
            post.Slides = [new PostSlideRequestDTO { SaveId = shown.SaveId, PageId = Guid.NewGuid() }];

            var result = await Validator.ValidateAsync(post);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.SlideSaveMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenASaveIsAddedTwice()
        {
            var card = Card();

            var result = await Validator.ValidateAsync(CreatePost(card, card));

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.DuplicateSaveMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenSaveIdIsEmpty()
        {
            var result = await Validator.ValidateAsync(CreatePost(new PostCardRequestDTO { SaveId = Guid.Empty, Type = SaveType.Identity }));

            Assert.False(result.IsValid);
            Assert.Contains(result.Errors, e => e.ErrorMessage == SaveMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenKindIsUnknown()
        {
            var result = await Validator.ValidateAsync(CreatePost(new PostCardRequestDTO { SaveId = Guid.NewGuid(), Type = (SaveType)7 }));

            Assert.False(result.IsValid);
            Assert.Contains(result.Errors, e => e.ErrorMessage == KindMessage);
        }
    }
}
