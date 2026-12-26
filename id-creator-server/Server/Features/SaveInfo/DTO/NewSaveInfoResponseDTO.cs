using Server.Features.SaveInfo.Enum;
using Server.Features.Post.DTO;


namespace Server.Features.SaveInfo.DTO
{
    public class SaveInfoResponseDTO<TSaveInfo>
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public DateTime SaveTime { get; set; }
        public TSaveInfo? SaveInfo { get; set; }
        public string PreviewImg { get; set; } = "";
        public List<LinkedPostDTO> LinkedPosts { get; set; } = [];
        public string? ShareCode { get; set; }
        public string? ShareSlug { get; set; }
    }

    public class SharedSaveResponseDTO
    {
        public string Code { get; set; } = "";
        public string Slug { get; set; } = "";
        public SaveType Type { get; set; }
        public string Name { get; set; } = "";
        public DateTime SaveTime { get; set; }
        public object? SaveInfo { get; set; }
        public Guid UserId { get; set; }
        public string UserName { get; set; } = "";
        public string UserIcon { get; set; } = "";
    }
}