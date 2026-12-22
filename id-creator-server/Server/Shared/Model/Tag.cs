namespace Server.Shared.Model
{
    public class Tag : TimestampedEntity
    {
        public Guid Id { get; set; }
        public string TagName { get; set; } = "";
        public Guid PostId { get; set; }
        public Post Post { get; set; } = null!;
    }
}
