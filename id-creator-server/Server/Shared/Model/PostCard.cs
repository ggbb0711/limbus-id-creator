using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace Server.Shared.Model
{
    public enum PostCardKind
    {
        Identity, Ego
    }

    [PrimaryKey(nameof(Id))]
    [Index(nameof(SaveId))]
    public class PostCard
    {
        private ImageObj? _preview;
        private ILazyLoader LazyLoader { get; set; } = null!;

        public PostCard() { }

        private PostCard(ILazyLoader lazyLoader)
        {
            LazyLoader = lazyLoader;
        }

        public Guid Id { get; set; }

        [ForeignKey(nameof(Post))]
        public Guid PostId { get; set; }
        public Post? Post { get; set; }

        public int Position { get; set; }
        public PostCardKind Kind { get; set; }
        public Guid? SaveId { get; set; }

        [ForeignKey(nameof(Preview))]
        public Guid? PreviewId { get; set; }
        public ImageObj? Preview
        {
            get => LazyLoader.Load(this, ref _preview);
            set => _preview = value;
        }

        [Column(TypeName = "jsonb")]
        public string SaveInfo { get; set; } = "{}";

        public ICollection<PostCardImage> Images { get; set; } = [];
    }
}
