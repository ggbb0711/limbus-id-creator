using Server.Features.Post;
using Server.Features.SaveInfo.Enum;
using Server.Features.Post.DTO;
using Server.Shared.Model;

namespace Server.Tests.Features.Post.DTO
{
    public class PostUpdateRequestDTOValidatorTest
    {
        private static readonly PostUpdateRequestDTOValidator Validator = new();

        private static PostUpdateRequestDTO Update(params PostCardUpdateDTO[] cards) => new() { Cards = [.. cards] };

        private static PostCardUpdateDTO Keep(Guid? id = null) => new() { CardId = id ?? Guid.NewGuid() };

        private static PostCardUpdateDTO FromSave(SaveType? kind = SaveType.Identity) => new() { SaveId = Guid.NewGuid(), Type = kind };

        [Fact]
        public async Task Validate_Passes_WithKeptAndNewCards()
        {
            var result = await Validator.ValidateAsync(Update(Keep(), FromSave(SaveType.Ego)));

            Assert.True(result.IsValid, string.Join(" ", result.Errors.Select(e => e.ErrorMessage)));
        }

        [Theory]
        [InlineData(1, true)]
        [InlineData(8, true)]
        [InlineData(0, false)]
        [InlineData(9, false)]
        public async Task Validate_ChecksCardCount(int count, bool valid)
        {
            var result = await Validator.ValidateAsync(Update([.. Enumerable.Range(0, count).Select(_ => Keep())]));

            Assert.Equal(valid, result.IsValid);
        }

        public static TheoryData<PostCardUpdateDTO> InvalidCards => new()
        {
            new PostCardUpdateDTO(),
            new PostCardUpdateDTO { CardId = Guid.NewGuid(), SaveId = Guid.NewGuid(), Type = SaveType.Identity },
            new PostCardUpdateDTO { CardId = Guid.Empty },
            new PostCardUpdateDTO { SaveId = Guid.Empty, Type = SaveType.Identity },
            new PostCardUpdateDTO { SaveId = Guid.NewGuid() },
            new PostCardUpdateDTO { SaveId = Guid.NewGuid(), Type = (SaveType)7 },
        };

        [Theory]
        [MemberData(nameof(InvalidCards))]
        public async Task Validate_Fails_WhenCardSourceIsInvalid(PostCardUpdateDTO card)
        {
            var result = await Validator.ValidateAsync(Update(card));

            Assert.False(result.IsValid);
        }

        [Fact]
        public async Task Validate_Fails_WhenSameCardIsKeptTwice()
        {
            var id = Guid.NewGuid();

            var result = await Validator.ValidateAsync(Update(Keep(id), Keep(id)));

            Assert.Contains(result.Errors, e => e.ErrorMessage == "Each image can only appear once");
        }

        [Theory]
        [InlineData(16, true)]
        [InlineData(17, false)]
        public async Task Validate_AllowsAtMostSixteenSlides(int slideCount, bool valid)
        {
            var card = Keep();
            var update = Update(card);
            update.Slides = [.. Enumerable.Range(0, slideCount).Select(_ => new PostSlideUpdateDTO { CardId = card.CardId, PageId = Guid.NewGuid() })];

            var result = await Validator.ValidateAsync(update);

            Assert.Equal(valid, result.IsValid);
            if (!valid) Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.SlideCountMessage);
        }

        [Fact]
        public async Task Validate_Passes_WhenEverySlideShowsACardAndEveryCardHasASlide()
        {
            var kept = Keep();
            var added = FromSave();
            var update = Update(kept, added);
            update.Slides = [new PostSlideUpdateDTO { SaveId = added.SaveId, PageId = Guid.NewGuid() }, new PostSlideUpdateDTO { CardId = kept.CardId, PageId = null }];

            var result = await Validator.ValidateAsync(update);

            Assert.True(result.IsValid, string.Join(" ", result.Errors.Select(e => e.ErrorMessage)));
        }

        public static TheoryData<string> BadSlideSets => new() { "unknown card", "card without slide", "new save without page" };

        [Theory]
        [MemberData(nameof(BadSlideSets))]
        public async Task Validate_Fails_WhenSlidesAndCardsDoNotMatch(string problem)
        {
            var kept = Keep();
            var added = FromSave();
            var update = Update(kept, added);
            var keptSlide = new PostSlideUpdateDTO { CardId = kept.CardId, PageId = Guid.NewGuid() };
            var addedSlide = new PostSlideUpdateDTO { SaveId = added.SaveId, PageId = Guid.NewGuid() };
            update.Slides = problem switch
            {
                "unknown card" => [keptSlide, addedSlide, new PostSlideUpdateDTO { CardId = Guid.NewGuid(), PageId = Guid.NewGuid() }],
                "card without slide" => [keptSlide],
                _ => [keptSlide, new PostSlideUpdateDTO { SaveId = added.SaveId }],
            };

            var result = await Validator.ValidateAsync(update);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.SlideSaveMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenAPageIsShownTwice()
        {
            var kept = Keep();
            var update = Update(kept);
            var pageId = Guid.NewGuid();
            update.Slides = [new PostSlideUpdateDTO { CardId = kept.CardId, PageId = pageId }, new PostSlideUpdateDTO { CardId = kept.CardId, PageId = pageId }];

            var result = await Validator.ValidateAsync(update);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.DuplicateSlideMessage);
        }

        [Fact]
        public async Task Validate_Fails_WhenTheSameSaveIsAddedTwice()
        {
            var added = FromSave();

            var result = await Validator.ValidateAsync(Update(added, new PostCardUpdateDTO { SaveId = added.SaveId, Type = SaveType.Ego }));

            Assert.Contains(result.Errors, e => e.ErrorMessage == PostRules.DuplicateSaveMessage);
        }

        [Fact]
        public async Task Validate_Fails_WithTooManyTags()
        {
            var dto = Update(Keep());
            dto.Tags = [.. Enumerable.Range(0, 22).Select(i => $"tag{i}")];

            var result = await Validator.ValidateAsync(dto);

            Assert.Contains(result.Errors, e => e.ErrorMessage == "Post cannot have more than 22 tags");
        }
    }
}
