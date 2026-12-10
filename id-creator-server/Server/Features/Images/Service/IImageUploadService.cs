using Server.Features.Images.DTO;

namespace Server.Features.Images.Service
{
    public interface IImageUploadService
    {
        Task<List<UploadTicketDTO>> CreateUploads(Guid userId, IReadOnlyList<UploadItemDTO> items);
    }
}
