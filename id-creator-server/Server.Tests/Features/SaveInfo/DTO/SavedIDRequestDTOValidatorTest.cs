using Server.Features.SaveInfo;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class SavedIDRequestDTOValidatorTest
    {
        private const string LayoutMessage = "Card layout must be Horizontal or Vertical";
        private const string WidthMessage = "Card width must be between 900 and 3200";
        private const string HeightMessage = "Card height must be between 700 and 3000";
        private const string DuplicateInputIdMessage = "Every skill must have a different input id";
        private static readonly Guid FirstId = Guid.Parse("1b4e28ba-2fa1-41d2-883f-0016d3cca427");
        private static readonly Guid SecondId = Guid.Parse("6f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6");

        private static readonly SavedIDRequestDTOValidator Validator = new();

        private static SavedIDRequestDTO CreateSave(CardLayout layout = CardLayout.Horizontal, int width = 1440, int height = 1000) => new()
        {
            SplashArt = "splash.png",
            SinnerIcon = "sinner.png",
            SkillDetails = [],
            Pages = [new PageRequestDTO { Id = Guid.NewGuid(), Layout = layout, Width = width, Height = height }],
        };

        [Fact]
        public async Task Validate_Passes_WithDefaultCardStyle()
        {
            var result = await Validator.ValidateAsync(CreateSave());

            Assert.True(result.IsValid, string.Join(" ", result.Errors.Select(e => e.ErrorMessage)));
        }

        [Theory]
        [InlineData(CardLayout.Horizontal)]
        [InlineData(CardLayout.Vertical)]
        public async Task Validate_Passes_ForEachLayout(CardLayout layout)
        {
            var result = await Validator.ValidateAsync(CreateSave(layout));

            Assert.True(result.IsValid, string.Join(" ", result.Errors.Select(e => e.ErrorMessage)));
        }

        [Fact]
        public async Task Validate_Fails_WhenLayoutIsNotDefined()
        {
            var result = await Validator.ValidateAsync(CreateSave((CardLayout)5));

            Assert.False(result.IsValid);
            Assert.Contains(result.Errors, e => e.ErrorMessage == LayoutMessage);
        }

        [Theory]
        [InlineData(900, true)]
        [InlineData(3200, true)]
        [InlineData(899, false)]
        [InlineData(3201, false)]
        public async Task Validate_ChecksWidthBounds(int width, bool valid)
        {
            var result = await Validator.ValidateAsync(CreateSave(width: width));

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == WidthMessage));
        }

        [Theory]
        [InlineData(700, true)]
        [InlineData(3000, true)]
        [InlineData(699, false)]
        [InlineData(3001, false)]
        public async Task Validate_ChecksHeightBounds(int height, bool valid)
        {
            var result = await Validator.ValidateAsync(CreateSave(height: height));

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == HeightMessage));
        }

        public static TheoryData<Guid[], bool> SkillInputIds => new()
        {
            { [], true },
            { [FirstId, SecondId], true },
            { [FirstId, FirstId], false },
            { [FirstId, SecondId, FirstId], false },
        };

        [Theory]
        [MemberData(nameof(SkillInputIds))]
        public async Task Validate_RequiresUniqueSkillInputIds(Guid[] inputIds, bool valid)
        {
            var save = CreateSave();
            save.SkillDetails = [.. inputIds.Select((id, i) => i % 2 == 0
                ? (SkillRequestBase)new RequestPassiveSkill { InputId = id }
                : new RequestCustomEffect { InputId = id })];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == DuplicateInputIdMessage));
        }

        [Theory]
        [InlineData(40, true)]
        [InlineData(41, false)]
        public async Task Validate_LimitsTheNumberOfSkills(int count, bool valid)
        {
            var save = CreateSave();
            save.SkillDetails = [.. Enumerable.Range(0, count).Select(_ => (SkillRequestBase)new RequestMentalEffect { InputId = Guid.NewGuid() })];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == SaveRules.TooManySkillsMessage));
        }

        [Theory]
        [InlineData(200, true)]
        [InlineData(201, false)]
        public async Task Validate_LimitsSkillNameLength(int length, bool valid)
        {
            var save = CreateSave();
            save.SkillDetails = [new RequestCustomEffect { InputId = Guid.NewGuid(), Name = new string('a', length) }];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == SaveRules.SkillNameMessage));
        }

        [Theory]
        [InlineData(20_000, 0, true)]
        [InlineData(20_001, 0, false)]
        [InlineData(19_900, 500_000, true)]
        public async Task Validate_LimitsEffectLength_WithoutCountingEmbeddedImages(int textLength, int imageLength, bool valid)
        {
            var image = imageLength == 0 ? "" : $"<img src=\"data:image/png;base64,{new string('A', imageLength)}\">";
            var text = new string('a', textLength - (image.Length == 0 ? 0 : "<img src=\"\">".Length));
            var save = CreateSave();
            save.SkillDetails = [new RequestOffenseSkill { InputId = Guid.NewGuid(), SkillEffect = text + image }];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == SaveRules.EffectLengthMessage));
        }

        [Theory]
        [InlineData(0, false)]
        [InlineData(1, true)]
        [InlineData(6, true)]
        [InlineData(7, false)]
        public async Task Validate_AllowsOneToSixPages(int count, bool valid)
        {
            var save = CreateSave();
            save.Pages = [.. Enumerable.Range(0, count).Select(_ => new PageRequestDTO { Id = Guid.NewGuid() })];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == PageRules.PageCountMessage));
        }

        [Fact]
        public async Task Validate_Fails_WhenTwoPagesShareAnId()
        {
            var save = CreateSave();
            save.Pages = [new PageRequestDTO { Id = FirstId }, new PageRequestDTO { Id = FirstId }];

            var result = await Validator.ValidateAsync(save);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PageRules.DuplicatePageIdMessage);
        }

        [Theory]
        [InlineData(true, false)]
        [InlineData(false, true)]
        public async Task Validate_PageSkillsMustBelongToTheCard(bool foreignSkill, bool valid)
        {
            var save = CreateSave();
            save.SkillDetails = [new RequestPassiveSkill { InputId = FirstId }];
            save.Pages[0].Skills = [new PageSkillRequestDTO { SkillId = foreignSkill ? SecondId : FirstId }];

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == PageRules.UnknownSkillMessage));
        }

        [Fact]
        public async Task Validate_Fails_WhenAPageListsASkillTwice()
        {
            var save = CreateSave();
            save.SkillDetails = [new RequestPassiveSkill { InputId = FirstId }];
            save.Pages[0].Skills = [new PageSkillRequestDTO { SkillId = FirstId }, new PageSkillRequestDTO { SkillId = FirstId, Hidden = true }];

            var result = await Validator.ValidateAsync(save);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PageRules.DuplicatePageSkillMessage);
        }

        [Theory]
        [InlineData(0, false)]
        [InlineData(40, true)]
        [InlineData(41, false)]
        public async Task Validate_ChecksPageNameLength(int length, bool valid)
        {
            var save = CreateSave();
            save.Pages[0].Name = new string('a', length);

            var result = await Validator.ValidateAsync(save);

            Assert.Equal(valid, !result.Errors.Any(e => e.ErrorMessage == PageRules.NameMessage));
        }

        [Fact]
        public async Task Validate_Fails_WhenSplashArtModeIsNotDefined()
        {
            var save = CreateSave();
            save.Pages[0].SplashArtMode = (SplashArtMode)7;

            var result = await Validator.ValidateAsync(save);

            Assert.Contains(result.Errors, e => e.ErrorMessage == PageRules.SplashArtModeMessage);
        }
    }
}
