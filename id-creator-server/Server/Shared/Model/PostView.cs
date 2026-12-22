namespace Server.Shared.Model
{
    public class PostView : TimestampedEntity
    {
        public Guid Id { get; set; }
        public Guid PostId { get; set; }
        public Guid? UserId { get; set; }
    }
}
