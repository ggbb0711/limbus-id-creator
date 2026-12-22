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
    }
}