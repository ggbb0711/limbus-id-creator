using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PageSkillConfiguration : IEntityTypeConfiguration<PageSkill>
    {
        public void Configure(EntityTypeBuilder<PageSkill> builder)
        {
            builder.HasKey(s => new { s.SaveId, s.PageId, s.SkillId });
            builder.HasOne<Skill>().WithMany().HasForeignKey(s => new { s.SaveId, s.SkillId }).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
