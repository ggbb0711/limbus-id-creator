using Server.Features.SaveInfo.Enum;
using System.Text.Json;

namespace Server.Features.Post.DTO
{
    public class PostCardRequestDTO
    {
        public Guid SaveId { get; set; }
        public SaveType Type { get; set; }
    }

    public class PostRefreshRequestDTO
    {
        public List<Guid> AddPageIds { get; set; } = [];
    }

    public class PostSlideRequestDTO
    {
        public Guid SaveId { get; set; }
        public Guid PageId { get; set; }
    }

    public class PostCardResponseDTO
    {
        public Guid Id { get; set; }
        public SaveType Type { get; set; }
        public Guid? SaveId { get; set; }
        public JsonElement Snapshot { get; set; }
    }
}
