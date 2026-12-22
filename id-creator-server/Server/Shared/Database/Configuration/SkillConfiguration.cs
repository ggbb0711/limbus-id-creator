using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class SkillConfiguration : IEntityTypeConfiguration<Skill>
    {
        public void Configure(EntityTypeBuilder<Skill> builder)
        {
            builder.HasKey(s => new { s.SaveId, s.Id });
            builder.Property(s => s.Type).HasConversion<string>();
            builder.Property(s => s.Data).HasColumnType("jsonb");
            builder.HasOne(s => s.Image).WithMany().HasForeignKey(s => s.ImageId).OnDelete(DeleteBehavior.Restrict);
        }
    }
}
