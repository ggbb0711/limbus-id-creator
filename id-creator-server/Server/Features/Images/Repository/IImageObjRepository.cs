using Server.Features.Images.Enum;
using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.Images.Repository
{
    public interface IImageObjRepository : IRepository<ImageObj>
    {
        Task<List<ImageObj>> GetAllImagesByStatus(ImageStatus status, int take = 10);
        Task<List<ImageObj>> FindUnreferenced(DateTime issuedBefore, int take);
        Task<bool> IsReferenced(Guid imageId);
        Task<ImageObj?> FindBySourceUrl(string sourceUrl);
        Task<List<ImageObj>> FindReusable(Guid ownerId, string sha256, long maxSize, DateTime issuedAfter);
        Task<int> CountIssued(Guid ownerId, DateTime issuedAfter);
        Task SaveOrDetach(ImageObj image);
        Task<bool> DeleteIfUnreferenced(ImageObj image, Func<Task> beforeCommit);
    }
}
