using Server.Features.SaveInfo.DTO;
using Server.Features.Post.DTO;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;

namespace Server.Features.Post.Service
{
    public interface IPostCardBuilder
    {
        Task<List<PostCard>> BuildAsync(Guid userId, IReadOnlyList<PostCardRequestDTO> cards, IReadOnlyList<PostSlideRequestDTO> slides);
        Task<Save> FindOwnedSave(Guid userId, Guid saveId, SaveType type);
        PostCard FromSave(Save save, IReadOnlyList<Guid> pageIds);
        ICardRequestDTO ShownCard(Save save);
        Task RefreshAsync(PostModel post, IReadOnlyCollection<Guid>? addPageIds = null);
    }
}
