

using Server.Shared.Repository;

namespace Server.Features.Post.Repository
{
    public interface IPostRepository : IRepository<PostModel>
    {
        Task<PostModel?> GetWithCards(Guid id);
        int GetPostCount(SearchPostOption option);
        Task<IReadOnlyCollection<Guid>> GetPostIdsWithCards(IReadOnlyCollection<Guid> postIds);
    }
}
