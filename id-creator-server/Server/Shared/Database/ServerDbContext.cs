using Microsoft.EntityFrameworkCore;
using Server.Shared.Model;

namespace Server.Shared.Database
{
    public class ServerDbContext: DbContext
    {
        public ServerDbContext(DbContextOptions<ServerDbContext> options):base(options)
        {
            AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<ImageObj>().HasIndex(i => i.SourceUrl).HasAnnotation("Npgsql:IndexMethod", "hash");

            modelBuilder.Entity<SavedIDInfo>().HasOne(s => s.ImageAttach).WithMany().HasForeignKey(s => s.ImageAttachId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SavedEGOInfo>().HasOne(s => s.ImageAttach).WithMany().HasForeignKey(s => s.ImageAttachId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SavedId>().HasOne(s => s.SplashArt).WithMany().HasForeignKey(s => s.SplashArtId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SavedId>().HasOne(s => s.SinnerIcon).WithMany().HasForeignKey(s => s.SinnerIconId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SavedEgo>().HasOne(s => s.SplashArt).WithMany().HasForeignKey(s => s.SplashArtId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SavedEgo>().HasOne(s => s.SinnerIcon).WithMany().HasForeignKey(s => s.SinnerIconId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<OffenseSkill>().HasOne(s => s.ImageAttach).WithMany().HasForeignKey(s => s.ImageAttachId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<DefenseSkill>().HasOne(s => s.ImageAttach).WithMany().HasForeignKey(s => s.ImageAttachId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CustomEffect>().HasOne(s => s.ImageAttach).WithMany().HasForeignKey(s => s.ImageAttachId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<User>().HasOne(u => u.UserIcon).WithMany().HasForeignKey(u => u.UserIconId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<PostCard>().HasOne(c => c.Preview).WithMany().HasForeignKey(c => c.PreviewId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<PostImage>().HasOne(i => i.Image).WithMany().HasForeignKey(i => i.ImageObjId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<PostCardImage>().HasOne(i => i.Image).WithMany().HasForeignKey(i => i.ImageObjId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<Post>().HasMany(p => p.Images).WithOne().HasForeignKey(i => i.PostId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<PostCard>().HasMany(c => c.Images).WithOne().HasForeignKey(i => i.PostCardId).OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SavedIDInfo>()
                .HasOne(s=>s.Saved)
                .WithOne()
                .HasForeignKey<SavedId>(s=>s.Id)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SavedEGOInfo>()
                .HasOne(s=>s.Saved)
                .WithOne()
                .HasForeignKey<SavedEgo>(s=>s.Id)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SavedId>()
                .HasOne(s=>s.Skill)
                .WithOne()
                .HasForeignKey<SavedSkill>("FK_SavedId_SavedSkill_key")
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SavedEgo>()
                .HasOne(s=>s.Skill)
                .WithOne()
                .HasForeignKey<SavedSkill>("FK_SavedEgo_SavedSkill_key")
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SavedId>().Property(s=>s.CardWidth).HasDefaultValue(1440);
            modelBuilder.Entity<SavedId>().Property(s=>s.CardHeight).HasDefaultValue(1000);
            modelBuilder.Entity<SavedEgo>().Property(s=>s.CardWidth).HasDefaultValue(1440);
            modelBuilder.Entity<SavedEgo>().Property(s=>s.CardHeight).HasDefaultValue(1000);

            modelBuilder.Entity<Post>()
                .HasMany(p=>p.Cards)
                .WithOne(c=>c.Post)
                .HasForeignKey(c=>c.PostId)
                .OnDelete(DeleteBehavior.Cascade);

        }
        public DbSet<User> Users { get; set; }
        public DbSet<SavedSkill> SavedSkill { get; set; }
        public DbSet<SavedIDInfo> SavedIDInfos { get; set; }
        public DbSet<SavedEGOInfo> SavedEGOInfos { get; set; }
        public DbSet<SavedId> SavedId { get; set; }
        public DbSet<SavedEgo> SavedEgo { get; set; }
        public DbSet<PassiveSkill> PassiveSkill { get; set; }
        public DbSet<OffenseSkill> OffenseSkill { get; set; }
        public DbSet<MentalEffect> MentalEffect { get; set; }
        public DbSet<DefenseSkill> DefenseSkill { get; set; }
        public DbSet<CustomEffect> CustomEffect { get; set; }
        public DbSet<Comment> Comment { get; set; }
        public DbSet<Tag> Tag { get; set; }
        public DbSet<Post> Post { get; set; }
        public DbSet<PostCard> PostCard { get; set; }
        public DbSet<PostView> PostView { get; set; }
        public DbSet<Session> Session { get; set; }
        public DbSet<ImageObj> ImageObjs { get; set; }
        public DbSet<PostImage> PostImages { get; set; }
        public DbSet<PostCardImage> PostCardImages { get; set; }
    }

}
