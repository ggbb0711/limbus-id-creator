using Server.Features.Images;
using Server.Features.Images.DTO;
using Server.Features.Images.Enum;

namespace Server.Tests.Features.Images.DTO
{
    public class CreateUploadsRequestDTOValidatorTest
    {
        private static readonly string Sha = new('a', 64);

        private static bool IsValid(params UploadItemDTO[] items) =>
            new CreateUploadsRequestDTOValidator().Validate(new CreateUploadsRequestDTO { Items = [.. items] }).IsValid;

        [Fact]
        public void Validate_Passes_ForAnImageWithinItsPurposeLimit()
        {
            Assert.True(IsValid(new UploadItemDTO { Purpose = ImagePurpose.SplashArt, Size = ImageUploadRules.MaxBytes(ImagePurpose.SplashArt), Sha256 = Sha }));
        }

        public static TheoryData<UploadItemDTO> InvalidItems => new()
        {
            new UploadItemDTO { Purpose = ImagePurpose.UserIcon, Size = ImageUploadRules.MaxBytes(ImagePurpose.UserIcon) + 1, Sha256 = Sha },
            new UploadItemDTO { Purpose = ImagePurpose.SkillImage, Size = 0, Sha256 = Sha },
            new UploadItemDTO { Purpose = (ImagePurpose)99, Size = 1, Sha256 = Sha },
            new UploadItemDTO { Purpose = ImagePurpose.SkillImage, Size = 1, Sha256 = "not-a-hash" },
        };

        [Theory]
        [MemberData(nameof(InvalidItems))]
        public void Validate_Fails_ForAnInvalidItem(UploadItemDTO item)
        {
            Assert.False(IsValid(item));
        }

        [Theory]
        [InlineData(0)]
        [InlineData(ImageUploadRules.MaxItemsPerRequest + 1)]
        public void Validate_Fails_ForTooFewOrTooManyItems(int count)
        {
            Assert.False(IsValid([.. Enumerable.Repeat(new UploadItemDTO { Purpose = ImagePurpose.SkillImage, Size = 1, Sha256 = Sha }, count)]));
        }
    }
}
