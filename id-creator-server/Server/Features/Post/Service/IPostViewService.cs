using Server.Shared.Model;

namespace Server.Features.Post.Service
{
    public interface IPostViewService
    {
        int GetViewCount(Guid postId);
        Task<Dictionary<Guid, int>> GetViewCounts(IReadOnlyCollection<Guid> postIds);
        Task<int> LogView(PostView view);
    }
}
