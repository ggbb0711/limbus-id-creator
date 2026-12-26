
namespace Server.Shared.Model
{
    public class Post : TimestampedEntity
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = "";
        public string Description { get; set; } = "";
        public DateTime? EditedAt { get; set; }
        public int ViewCount { get; set; }
        public bool IsActive { get; set; } = true;
        public bool IsRemoved { get; set; }
        public string Code { get; set; } = "";
        public string Slug { get; set; } = "";
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
        public ICollection<PostCard> Cards { get; set; } = [];
        public ICollection<PostSlide> Slides { get; set; } = [];
        public ICollection<Tag> Tags { get; set; } = [];
        public ICollection<Comment> Comments { get; set; } = [];
        public ICollection<PostView> Views { get; set; } = [];

        public bool IsHidden() => !IsActive || IsRemoved;
    }
}
