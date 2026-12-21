using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace Server.Shared.Model
{
    [PrimaryKey(nameof(PostCardId), nameof(ImageObjId))]
    [Index(nameof(ImageObjId))]
    public class PostCardImage
    {
        public Guid PostCardId { get; set; }

        [ForeignKey(nameof(Image))]
        public Guid ImageObjId { get; set; }
        public ImageObj Image { get; set; } = null!;
    }
}
