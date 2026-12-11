using Server.Features.Images.DTO;
using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Exception;
using Server.Shared.Model;

namespace Server.Features.Images.Service
{
    public class ImageUploadService(IImageObjRepository imageObjRepository, IImageStorage storage) : IImageUploadService
    {
        public async Task<List<UploadTicketDTO>> CreateUploads(Guid userId, IReadOnlyList<UploadItemDTO> items)
        {
            var unclaimed = await imageObjRepository.CountIssued(userId, DateTime.UtcNow - ImageUploadRules.UnclaimedExpiry);
            var tickets = new List<UploadTicketDTO>();

            foreach (var item in items)
            {
                var sha256 = item.Sha256.ToLowerInvariant();
                var reusable = await FindReusable(userId, sha256, ImageUploadRules.MaxBytes(item.Purpose));
                if (reusable != null)
                {
                    tickets.Add(new UploadTicketDTO { FileId = reusable.Id, PublicUrl = reusable.Url, Reused = true });
                    continue;
                }

                if (++unclaimed > ImageUploadRules.MaxUnclaimedPerUser) throw new ConflictException(ApiErrors.TooManyPendingUploads);
                var imageId = Guid.NewGuid();
                var image = await imageObjRepository.AddAsync(new ImageObj
                {
                    Id = imageId,
                    StorageKey = ImageUploadRules.ObjectKeyOf(imageId),
                    OwnerId = userId,
                    Sha256 = sha256,
                    Size = item.Size,
                    Status = ImageStatus.Issued,
                });
                tickets.Add(new UploadTicketDTO
                {
                    FileId = image.Id,
                    PublicUrl = image.Url,
                    Post = await storage.CreatePresignedPost(image.StorageKey!, item.Size),
                });
            }

            await imageObjRepository.SaveChangeAsync();
            return tickets;
        }

        private async Task<ImageObj?> FindReusable(Guid userId, string sha256, long maxSize)
        {
            var candidates = await imageObjRepository.FindReusable(userId, sha256, maxSize, DateTime.UtcNow - ImageUploadRules.ReusableUnclaimedAge);
            foreach (var candidate in candidates)
            {
                var stillStored = candidate.Status == ImageStatus.Stored
                    ? await imageObjRepository.IsReferenced(candidate.Id)
                    : candidate.StorageKey != null && await storage.IsWebpObject(candidate.StorageKey);
                if (stillStored) return candidate;
            }
            return null;
        }
    }
}
