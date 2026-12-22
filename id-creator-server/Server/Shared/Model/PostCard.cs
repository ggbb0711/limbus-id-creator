using Server.Features.SaveInfo.Enum;

namespace Server.Shared.Model
{
    public class PostCard : TimestampedEntity
    {
        public Guid Id { get; set; }
        public Guid PostId { get; set; }
        public Post? Post { get; set; }
        public int Position { get; set; }
        public SaveType Type { get; set; }
        public Guid? SaveId { get; set; }
        public Guid? PreviewId { get; set; }
        public ImageObj? Preview { get; set; }
        public string SaveInfo { get; set; } = "{}";
        public ICollection<PostCardImage> Images { get; set; } = [];
    }
}
