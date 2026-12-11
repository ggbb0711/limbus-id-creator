using Server.Features.Images.Enum;
using Server.Shared.Model;

namespace Server.Features.Images.Service
{
    public interface IImageObjService
    {
        Task<List<ImageObj>> GetImagesByStatus(ImageStatus status, int take = 10);
        Task MarkUploaded(ImageObj image, string storageKey);
        Task MarkStored(ImageObj image);
        Task<int> DeleteUnreferencedImages(int take = 500);
    }
}
