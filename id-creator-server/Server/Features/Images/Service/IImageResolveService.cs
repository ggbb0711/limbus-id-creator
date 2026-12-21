using Server.Features.Images.Enum;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Features.Images.Service
{
    public interface IImageResolveService
    {
        Task ResolveSlots(Guid userId, IEnumerable<SavedImage> slots, IReadOnlyDictionary<string, Guid> imageIds);
        Task<ImageObj> ResolveFile(Guid userId, Guid imageId, ImagePurpose purpose);
    }
}
