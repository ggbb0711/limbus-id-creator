using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PostSlideConfiguration : IEntityTypeConfiguration<PostSlide>
    {
        public void Configure(EntityTypeBuilder<PostSlide> builder)
        {
            builder.HasKey(s => s.Id);
            builder.HasIndex(s => new { s.PostId, s.Position });
            builder.HasIndex(s => s.ImageId);
            builder.HasOne(s => s.Image).WithMany().HasForeignKey(s => s.ImageId).OnDelete(DeleteBehavior.Restrict);
        }
    }
}
