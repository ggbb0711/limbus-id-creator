using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Exception;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Features.Images.Service
{
    public class ImageResolveService(IImageObjRepository imageObjRepository, IImageStorage storage) : IImageResolveService
    {
        private readonly Dictionary<string, ImageObj> _staticImages = [];

        public async Task ResolveSlots(Guid userId, IEnumerable<SavedImage> slots, IReadOnlyDictionary<string, Guid> imageIds)
        {
            foreach (var slot in slots.ToList())
            {
                var url = slot.Image.SourceUrl ?? "";
                if (url.Length == 0 || url.StartsWith(ImageUploadRules.StaticImagePrefix))
                    slot.Assign(await StaticImage(url));
                else if (imageIds.TryGetValue(url, out var imageId))
                    slot.Assign(await ResolveFile(userId, imageId, slot.Purpose));
                else
                    throw new BadRequestException(ApiErrors.ImageNotUploaded);
            }
        }

        public async Task<ImageObj> ResolveFile(Guid userId, Guid imageId, ImagePurpose purpose)
        {
            var image = await imageObjRepository.GetByIdAsync(imageId)
                ?? throw new BadRequestException(ApiErrors.ImageNotUploaded);
            if (image.Size > ImageUploadRules.MaxBytes(purpose)) throw new BadRequestException(ApiErrors.ImageNotUploaded);
            if (image.Status != ImageStatus.Issued) return image;

            if (image.OwnerId != userId
                || image.CreatedAt < DateTime.UtcNow - ImageUploadRules.UnclaimedExpiry
                || image.StorageKey == null
                || !await storage.IsWebpObject(image.StorageKey))
                throw new BadRequestException(ApiErrors.ImageNotUploaded);

            await storage.MarkClaimed(image.StorageKey);
            image.Status = ImageStatus.Stored;
            return image;
        }

        private async Task<ImageObj> StaticImage(string url)
        {
            if (_staticImages.TryGetValue(url, out var cached)) return cached;
            var image = await imageObjRepository.FindBySourceUrl(url)
                ?? await imageObjRepository.AddAsync(new ImageObj { Id = Guid.NewGuid(), SourceUrl = url, Status = ImageStatus.Stored });
            _staticImages[url] = image;
            return image;
        }
    }
}
