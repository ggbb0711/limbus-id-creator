namespace Server.Shared.Model
{
    public class PostSlide : TimestampedEntity
    {
        public Guid Id { get; set; }
        public Guid PostId { get; set; }
        public Guid? PostCardId { get; set; }
        public PostCard? Card { get; set; }
        public Guid? PageId { get; set; }
        public int Position { get; set; }
        public Guid ImageId { get; set; }
        public ImageObj Image { get; set; } = null!;
    }
}
