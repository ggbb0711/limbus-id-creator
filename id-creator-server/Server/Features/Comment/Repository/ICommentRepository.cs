

using Server.Shared.Repository;

namespace Server.Features.Comment.Repository
{
    public interface ICommentRepository : IRepository<CommentModel>
    {
        int GetCommentCount(Guid postId);
        Task<Dictionary<Guid, int>> GetCommentCounts(IReadOnlyCollection<Guid> postIds);
    }
}
