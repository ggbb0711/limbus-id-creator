using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class SaveCardConfiguration : IEntityTypeConfiguration<SaveCard>
    {
        public void Configure(EntityTypeBuilder<SaveCard> builder)
        {
            builder.HasKey(c => c.SaveId);
            builder.Property(c => c.Stats).HasColumnType("jsonb");
            builder.HasOne(c => c.SplashArt).WithMany().HasForeignKey(c => c.SplashArtId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(c => c.SinnerIcon).WithMany().HasForeignKey(c => c.SinnerIconId).OnDelete(DeleteBehavior.Restrict);
            builder.HasMany(c => c.Skills).WithOne().HasForeignKey(s => s.SaveId).OnDelete(DeleteBehavior.Cascade);
            builder.HasMany(c => c.Pages).WithOne().HasForeignKey(p => p.SaveId).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
