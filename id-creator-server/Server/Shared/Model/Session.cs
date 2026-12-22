namespace Server.Shared.Model
{
    public class Session : TimestampedEntity
    {
        public Guid Id { get; set; }
        public DateTime ExpiresAt { get; set; }
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
    }
}
