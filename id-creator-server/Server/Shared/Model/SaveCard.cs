namespace Server.Shared.Model
{
    public class SaveCard : TimestampedEntity
    {
        public Guid SaveId { get; set; }
        public string Title { get; set; } = "";
        public string Name { get; set; } = "";
        public string SinnerColor { get; set; } = "";
        public Guid? SplashArtId { get; set; }
        public ImageObj? SplashArt { get; set; }
        public Guid? SinnerIconId { get; set; }
        public ImageObj? SinnerIcon { get; set; }
        public string Stats { get; set; } = "{}";
        public ICollection<Skill> Skills { get; set; } = [];
        public ICollection<SavePage> Pages { get; set; } = [];
    }
}
