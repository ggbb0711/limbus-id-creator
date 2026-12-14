using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class SavedEgoRequestDTOValidatorTest
    {
        private const string LayoutMessage = "Card layout must be Horizontal or Vertical";
        private const string WidthMessage = "Card width must be between 900 and 3200";
        private const string HeightMessage = "Card height must be between 700 and 3000";
        private const string DuplicateInputIdMessage = "Every skill must have a different input id";
        private static readonly Guid FirstId = Guid.Parse("1b4e28ba-2fa1-41d2-883f-0016d3cca427");
        private static readonly Guid SecondId = Guid.Parse("6f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6");

        private static readonly SavedEgoRequestDTODTOValidator Validator = new();

        private static SavedEgoRequestDTO CreateSave(CardLayout layout = CardLayout.Horizontal, int width = 1440, int height = 1000) => new()
        {
            SinResistant = new SavedEgoRequestDTO.SinResistantObj(),
            SinCost = new SavedEgoRequestDTO.SinCostObj(),
            SplashArt = "splash.png",
            SinnerIcon = "sinner.png",
            SplashArtTranslation = new SplashArtTranslationObj(),
            SkillDetails = [],
            CardLayout = layout,
            CardWidth = width,
            CardHeight = height,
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
    }
}
