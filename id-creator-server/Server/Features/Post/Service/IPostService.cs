using Server.Shared.Model;
using Server.Features.Post.Repository;

namespace Server.Features.Post.Service
{
    public interface IPostService
    {
        public Task<PostModel?> GetPostById(Guid postId);
        public Task<PostModel?> GetPostByCode(string code);
        public Task<List<PostModel>> FindPosts(SearchPostOption option);
        public Task<PostModel> CreatePost(PostModel newPost);
        public int GetPostCount(SearchPostOption option);
        public Task<IReadOnlyCollection<Guid>> GetPostIdsWithCards(IReadOnlyCollection<Guid> postIds);
        public Task<Dictionary<Guid, List<PostModel>>> FindPostsBySave(IReadOnlyCollection<Guid> saveIds);
        public Task UnlinkSave(Guid saveId);
        public Task<PostModel> UpdatePost(PostModel post, string description, IReadOnlyList<string> tags, IReadOnlyList<PostCard> cards, IReadOnlyList<PostSlide>? slides);
        public Task<PostModel> SaveEdit(PostModel post);
        public Task RemovePost(PostModel post);
    }
}
