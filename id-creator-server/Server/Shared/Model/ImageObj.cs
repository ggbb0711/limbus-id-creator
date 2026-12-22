using Server.Features.Images.Enum;
using Server.Shared.CloudStorage;

namespace Server.Shared.Model
{
    public class ImageObj : TimestampedEntity
    {
        public Guid Id { get; set; }
        public string? StorageKey { get; set; }
        public string? SourceUrl { get; set; }
        public Guid? OwnerId { get; set; }
        public string? Sha256 { get; set; }
        public long? Size { get; set; }
        public ImageStatus Status { get; set; } = ImageStatus.Stored;

        public string Url => SourceUrl ?? (StorageKey == null ? "" : ImageHost.BaseUrl + StorageKey);
    }
}
