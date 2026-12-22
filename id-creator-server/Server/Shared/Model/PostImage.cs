namespace Server.Shared.Model
{
    public class PostImage : TimestampedEntity
    {
        public Guid Id { get; set; }
        public Guid PostId { get; set; }
        public int Position { get; set; }
        public Guid ImageObjId { get; set; }
        public ImageObj Image { get; set; } = null!;
    }
}
