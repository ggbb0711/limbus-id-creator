using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace Server.Shared.Model
{
    [PrimaryKey(nameof(Id))]
    [Index(nameof(PostId))]
    [Index(nameof(ImageObjId))]
    public class PostImage
    {
        private ImageObj? _image;
        private ILazyLoader LazyLoader { get; set; } = null!;

        public PostImage() { }

        private PostImage(ILazyLoader lazyLoader)
        {
            LazyLoader = lazyLoader;
        }

        public Guid Id { get; set; }
        public Guid PostId { get; set; }
        public int Position { get; set; }

        [ForeignKey(nameof(Image))]
        public Guid ImageObjId { get; set; }
        public ImageObj Image
        {
            get => LazyLoader.Load(this, ref _image)!;
            set => _image = value;
        }
    }
}
