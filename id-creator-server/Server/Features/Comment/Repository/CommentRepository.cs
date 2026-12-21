using Microsoft.EntityFrameworkCore;
using Server.Shared.Database;
using Server.Shared.Repository;

namespace Server.Features.Comment.Repository
{
    public class CommentRepository(ServerDbContext ctx): Repository<CommentModel>(ctx), ICommentRepository
    {

        public int GetCommentCount(Guid postId)
        {
            return _ctx.Comment.Where(c=>c.PostId==postId).Count();
        }

        public async Task<Dictionary<Guid, int>> GetCommentCounts(IReadOnlyCollection<Guid> postIds)
        {
            if (postIds.Count == 0) return [];
            return await _ctx.Comment
                .Where(c => postIds.Contains(c.PostId))
                .GroupBy(c => c.PostId)
                .Select(g => new { PostId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.PostId, x => x.Count);
        }
    }
}
