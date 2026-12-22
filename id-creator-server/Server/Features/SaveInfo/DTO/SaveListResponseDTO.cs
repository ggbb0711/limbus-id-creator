namespace Server.Features.SaveInfo.DTO
{
    public class SaveListResponseDTO<TSaveInfo>
    {
        public List<SaveInfoResponseDTO<TSaveInfo>> List { get; set; } = [];
        public int Total { get; set; } = 0;
    }
}
