using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PostCardConfiguration : IEntityTypeConfiguration<PostCard>
    {
        public void Configure(EntityTypeBuilder<PostCard> builder)
        {
            builder.HasKey(c => c.Id);
            builder.HasIndex(c => c.SaveId);
            builder.Property(c => c.Type).HasConversion<string>();
            builder.Property(c => c.Snapshot).HasColumnType("jsonb");
            builder.HasMany(c => c.Slides).WithOne(s => s.Card).HasForeignKey(s => s.PostCardId).OnDelete(DeleteBehavior.Cascade);
            builder.HasMany(c => c.Images).WithOne().HasForeignKey(i => i.PostCardId).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
