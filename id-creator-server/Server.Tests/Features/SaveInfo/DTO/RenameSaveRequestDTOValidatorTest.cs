using Server.Features.SaveInfo.DTO;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class RenameSaveRequestDTOValidatorTest
    {
        private static readonly RenameSaveRequestDTOValidator Validator = new();

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
        public async Task Validate_Fails_WhenNameIsEmptyOrTooLong(string? name)
        {
            var result = await Validator.ValidateAsync(new RenameSaveRequestDTO { Name = name! });

            Assert.False(result.IsValid);
        }

        [Theory]
        [InlineData("a")]
        [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
        [InlineData("  aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa  ")]
        public async Task Validate_Passes_WhenTrimmedNameIsBetween1And65Characters(string name)
        {
            var result = await Validator.ValidateAsync(new RenameSaveRequestDTO { Name = name });

            Assert.True(result.IsValid);
        }
    }
}
