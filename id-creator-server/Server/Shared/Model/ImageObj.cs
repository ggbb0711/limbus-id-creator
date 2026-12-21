using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;
using Server.Features.Images.Enum;
using Server.Shared.CloudStorage;

namespace Server.Shared.Model
{
    [PrimaryKey(nameof(Id))]
    [Index(nameof(StorageKey), IsUnique = true)]
    [Index(nameof(OwnerId), nameof(Sha256))]
    [Index(nameof(Status), nameof(CreatedAt))]
    public class ImageObj
    {
        public Guid Id { get; set; }
        public string? StorageKey { get; set; }
        public string? SourceUrl { get; set; }
        public Guid? OwnerId { get; set; }
        public string? Sha256 { get; set; }
        public long? Size { get; set; }
        public ImageStatus Status { get; set; } = ImageStatus.Stored;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [NotMapped]
        public string Url => SourceUrl ?? (StorageKey == null ? "" : ImageHost.BaseUrl + StorageKey);
    }
}
