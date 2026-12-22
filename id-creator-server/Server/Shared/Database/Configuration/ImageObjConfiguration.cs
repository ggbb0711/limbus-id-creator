using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Server.Shared.Model;

namespace Server.Shared.Database.Configuration
{
    public class ImageObjConfiguration : IEntityTypeConfiguration<ImageObj>
    {
        public void Configure(EntityTypeBuilder<ImageObj> builder)
        {
            builder.HasKey(i => i.Id);
            builder.Ignore(i => i.Url);
            builder.HasIndex(i => i.StorageKey).IsUnique();
            builder.HasIndex(i => new { i.OwnerId, i.Sha256 });
            builder.HasIndex(i => new { i.Status, i.CreatedAt });
            builder.HasIndex(i => i.SourceUrl).HasMethod("hash");
        }
    }
}
