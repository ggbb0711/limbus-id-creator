using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PostImageConfiguration : IEntityTypeConfiguration<PostImage>
    {
        public void Configure(EntityTypeBuilder<PostImage> builder)
        {
            builder.HasKey(i => i.Id);
            builder.HasOne(i => i.Image).WithMany().HasForeignKey(i => i.ImageObjId).OnDelete(DeleteBehavior.Restrict);
        }
    }
}
