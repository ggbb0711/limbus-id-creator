using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class SavePageConfiguration : IEntityTypeConfiguration<SavePage>
    {
        public void Configure(EntityTypeBuilder<SavePage> builder)
        {
            builder.HasKey(p => new { p.SaveId, p.Id });
            builder.Property(p => p.Layout).HasConversion<string>();
            builder.Property(p => p.SplashArtMode).HasConversion<string>();
            builder.HasOne(p => p.Preview).WithMany().HasForeignKey(p => p.PreviewId).OnDelete(DeleteBehavior.Restrict);
            builder.HasMany(p => p.Skills).WithOne().HasForeignKey(s => new { s.SaveId, s.PageId }).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
