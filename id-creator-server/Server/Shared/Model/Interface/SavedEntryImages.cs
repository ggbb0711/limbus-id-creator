using Server.Features.Images.Enum;

namespace Server.Shared.Model.Interface
{
    public record SavedImage(ImageObj Image, ImagePurpose Purpose, Action<ImageObj> Assign);

    public static class SavedEntryImages
    {
        public static IEnumerable<SavedImage> ImagesOf<TSaved>(this ISavedEntry<TSaved> save) where TSaved : ISavedPayload
        {
            var saved = save.Saved;
            var skill = saved.Skill;
            IEnumerable<SavedImage?> images =
            [
                Slot(save.ImageAttach, ImagePurpose.Thumbnail, image => { save.ImageAttach = image; save.ImageAttachId = image.Id; }),
                Slot(saved.SplashArt, ImagePurpose.SplashArt, image => { saved.SplashArt = image; saved.SplashArtId = image.Id; }),
                Slot(saved.SinnerIcon, ImagePurpose.SinnerIcon, image => { saved.SinnerIcon = image; saved.SinnerIconId = image.Id; }),
                .. skill.OffenseSkills.Select(s => AttachSlot(s, ImagePurpose.SkillImage)),
                .. skill.DefenseSkills.Select(s => AttachSlot(s, ImagePurpose.SkillImage)),
                .. skill.CustomEffects.Select(s => AttachSlot(s, ImagePurpose.CustomEffectImage)),
            ];
            return images.OfType<SavedImage>();
        }

        private static SavedImage? AttachSlot(IImageAttach owner, ImagePurpose purpose) =>
            Slot(owner.ImageAttach, purpose, image => { owner.ImageAttach = image; owner.ImageAttachId = image.Id; });

        private static SavedImage? Slot(ImageObj? image, ImagePurpose purpose, Action<ImageObj> assign) =>
            image == null ? null : new SavedImage(image, purpose, assign);
    }
}
