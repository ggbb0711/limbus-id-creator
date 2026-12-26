using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Features.Post;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class SaveConfiguration : IEntityTypeConfiguration<Save>
    {
        public void Configure(EntityTypeBuilder<Save> builder)
        {
            builder.HasKey(s => s.Id);
            builder.HasIndex(s => new { s.UserId, s.Type, s.SaveTime });
            builder.Property(s => s.Type).HasConversion<string>();
            builder.Property(s => s.ShareCode).HasMaxLength(PostRules.CodeLength);
            builder.HasIndex(s => s.ShareCode).IsUnique();
            builder.HasOne(s => s.User).WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            builder.HasOne(s => s.Card).WithOne().HasForeignKey<SaveCard>(c => c.SaveId).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
