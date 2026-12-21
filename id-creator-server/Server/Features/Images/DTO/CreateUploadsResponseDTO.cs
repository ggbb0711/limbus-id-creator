using Server.Shared.CloudStorage.Service;

namespace Server.Features.Images.DTO
{
    public class UploadTicketDTO
    {
        public Guid FileId { get; set; }
        public string PublicUrl { get; set; } = "";
        public bool Reused { get; set; }
        public PresignedPost? Post { get; set; }
    }

    public class CreateUploadsResponseDTO
    {
        public List<UploadTicketDTO> Items { get; set; } = [];
    }
}
