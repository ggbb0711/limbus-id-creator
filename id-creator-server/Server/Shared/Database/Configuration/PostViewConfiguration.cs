using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class PostViewConfiguration : IEntityTypeConfiguration<PostView>
    {
        public void Configure(EntityTypeBuilder<PostView> builder)
        {
            builder.HasKey(v => v.Id);
            builder.HasIndex(v => v.PostId);
            builder.HasOne<Post>().WithMany(p => p.Views).HasForeignKey(v => v.PostId).OnDelete(DeleteBehavior.Cascade);
            builder.HasOne<User>().WithMany().HasForeignKey(v => v.UserId).OnDelete(DeleteBehavior.SetNull);
        }
    }
}
