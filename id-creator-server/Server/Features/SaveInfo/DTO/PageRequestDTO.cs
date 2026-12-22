using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.DTO
{
    public class PageRequestDTO
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = SaveRules.DefaultPageName;
        public CardLayout Layout { get; set; } = CardLayout.Horizontal;
        public int Width { get; set; } = PageRules.DefaultWidth;
        public int Height { get; set; } = PageRules.DefaultHeight;
        public SplashArtMode SplashArtMode { get; set; } = SplashArtMode.Beside;
        public double SplashArtScale { get; set; } = PageRules.DefaultSplashScale;
        public SplashArtTranslationObj SplashArtTranslation { get; set; } = new();
        public bool HideStats { get; set; }
        public bool HideSinCost { get; set; }
        public bool HideSinResistance { get; set; }
        public bool IsPreview { get; set; }
        public string PreviewImg { get; set; } = "";
        public List<PageSkillRequestDTO> Skills { get; set; } = [];
    }

    public class PageSkillRequestDTO
    {
        public Guid SkillId { get; set; }
        public bool Hidden { get; set; }
        public bool Shortened { get; set; }
    }
}
