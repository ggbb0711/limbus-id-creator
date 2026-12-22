namespace Server.Shared.Model
{
    public class User : TimestampedEntity
    {
        public Guid Id { get; set; }
        public string UserEmail { get; set; } = "";
        public string UserName { get; set; } = "";
        public Guid UserIconId { get; set; }
        public ImageObj UserIcon { get; set; } = null!;
        public bool IsActive { get; set; } = true;
        public bool IsRemoved { get; set; }
        public ICollection<Comment> Comments { get; set; } = [];
        public ICollection<Post> Posts { get; set; } = [];

        public bool IsBanned() => !IsActive || IsRemoved;
    }
}
