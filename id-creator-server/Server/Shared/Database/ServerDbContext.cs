using Microsoft.EntityFrameworkCore;
using Server.Shared.Model;

namespace Server.Shared.Database
{
    public class ServerDbContext(DbContextOptions<ServerDbContext> options) : DbContext(options)
    {
        public DbSet<User> Users { get; set; }
        public DbSet<Session> Sessions { get; set; }
        public DbSet<Post> Posts { get; set; }
        public DbSet<PostCard> PostCards { get; set; }
        public DbSet<PostSlide> PostSlides { get; set; }
        public DbSet<PostCardImage> PostCardImages { get; set; }
        public DbSet<PostView> PostViews { get; set; }
        public DbSet<Comment> Comments { get; set; }
        public DbSet<Tag> Tags { get; set; }
        public DbSet<ImageObj> ImageObjs { get; set; }
        public DbSet<Save> Saves { get; set; }
        public DbSet<SaveCard> SaveCards { get; set; }
        public DbSet<Skill> Skills { get; set; }
        public DbSet<SavePage> SavePages { get; set; }
        public DbSet<PageSkill> PageSkills { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(ServerDbContext).Assembly);
        }
    }
}
