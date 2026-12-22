using Server.Features.SaveInfo;
using Server.Features.SaveInfo.Enum;

namespace Server.Shared.Model
{
    public class SavePage : TimestampedEntity
    {
        public Guid SaveId { get; set; }
        public Guid Id { get; set; }
        public string Name { get; set; } = SaveRules.DefaultPageName;
        public int Position { get; set; }
        public Guid? PreviewId { get; set; }
        public ImageObj? Preview { get; set; }
        public CardLayout Layout { get; set; } = CardLayout.Horizontal;
        public int Width { get; set; } = PageRules.DefaultWidth;
        public int Height { get; set; } = PageRules.DefaultHeight;
        public SplashArtMode SplashArtMode { get; set; } = SplashArtMode.Beside;
        public double SplashArtScale { get; set; } = PageRules.DefaultSplashScale;
        public double SplashArtX { get; set; }
        public double SplashArtY { get; set; }
        public bool HideStats { get; set; }
        public bool HideSinCost { get; set; }
        public bool HideSinResistance { get; set; }
        public bool IsPreview { get; set; }
        public ICollection<PageSkill> Skills { get; set; } = [];
    }
}
