using Server.Features.Images.Enum;
using Server.Features.SaveInfo.Enum;

namespace Server.Shared.Model.Interface
{
    public record SavedImage(ImageObj Image, ImagePurpose Purpose, Action<ImageObj> Assign);

    public static class SaveImages
    {
        public static IEnumerable<SavedImage> ImagesOf(this SaveCard card)
        {
            IEnumerable<SavedImage?> images =
            [
                .. card.Pages.OrderBy(p => p.Position).Select(page => Slot(page.Preview, ImagePurpose.Thumbnail, image => { page.Preview = image; page.PreviewId = image.Id; })),
                Slot(card.SplashArt, ImagePurpose.SplashArt, image => { card.SplashArt = image; card.SplashArtId = image.Id; }),
                Slot(card.SinnerIcon, ImagePurpose.SinnerIcon, image => { card.SinnerIcon = image; card.SinnerIconId = image.Id; }),
                .. card.Skills.Select(skill => Slot(skill.Image, PurposeOf(skill.Type), image => { skill.Image = image; skill.ImageId = image.Id; })),
            ];
            return images.OfType<SavedImage>();
        }

        private static ImagePurpose PurposeOf(SkillType type) =>
            type == SkillType.CustomEffect ? ImagePurpose.CustomEffectImage : ImagePurpose.SkillImage;

        private static SavedImage? Slot(ImageObj? image, ImagePurpose purpose, Action<ImageObj> assign) =>
            image == null ? null : new SavedImage(image, purpose, assign);
    }
}
