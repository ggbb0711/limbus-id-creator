using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PostCardImageConfiguration : IEntityTypeConfiguration<PostCardImage>
    {
        public void Configure(EntityTypeBuilder<PostCardImage> builder)
        {
            builder.HasKey(i => new { i.PostCardId, i.ImageObjId });
            builder.HasOne(i => i.Image).WithMany().HasForeignKey(i => i.ImageObjId).OnDelete(DeleteBehavior.Restrict);
        }
    }
}
