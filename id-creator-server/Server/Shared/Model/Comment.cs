namespace Server.Shared.Model
{
    public class Comment : TimestampedEntity
    {
        public Guid Id { get; set; }
        public string Content { get; set; } = "";
        public Guid PostId { get; set; }
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
    }
}
