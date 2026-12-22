namespace Server.Shared.Model
{
    public class PostCardImage
    {
        public Guid PostCardId { get; set; }
        public Guid ImageObjId { get; set; }
        public ImageObj Image { get; set; } = null!;
    }
}
