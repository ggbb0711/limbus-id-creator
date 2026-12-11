using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Model;

namespace Server.Features.Images.Service
{
    public class ImageObjService(IImageObjRepository imageObjRepository, IDeleteService deleteService) : IImageObjService
    {
        public Task<List<ImageObj>> GetImagesByStatus(ImageStatus status, int take = 10) =>
            imageObjRepository.GetAllImagesByStatus(status, take);

        public async Task MarkUploaded(ImageObj image, string storageKey)
        {
            image.StorageKey = storageKey;
            image.SourceUrl = null;
            image.Status = ImageStatus.Stored;
            await imageObjRepository.SaveOrDetach(image);
        }

        public async Task MarkStored(ImageObj image)
        {
            image.Status = ImageStatus.Stored;
            await imageObjRepository.SaveOrDetach(image);
        }

        public async Task<int> DeleteUnreferencedImages(int take = 500)
        {
            var issuedBefore = DateTime.UtcNow - ImageUploadRules.UnclaimedExpiry - ImageUploadRules.SweepGrace;
            var images = await imageObjRepository.FindUnreferenced(issuedBefore, take);
            var deleted = 0;
            foreach (var image in images)
            {
                try
                {
                    var storageKey = image.StorageKey;
                    var removed = await imageObjRepository.DeleteIfUnreferenced(image, () =>
                        storageKey == null ? Task.CompletedTask : deleteService.Delete(storageKey));
                    if (removed) deleted++;
                }
                catch (System.Exception ex)
                {
                    Console.WriteLine(ex.Message);
                }
            }
            return deleted;
        }
    }
}
