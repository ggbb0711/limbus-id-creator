using System.Text.RegularExpressions;

namespace Server.Features.SaveInfo
{
    public static class SaveRules
    {
        public const int MaxSkills = 40;
        public const int MaxEffectLength = 20_000;
        public const int MaxSkillNameLength = 200;
        public const int MaxSavesPerUser = 50;
        public const int MaxSaveNameLength = 65;
        public const string DefaultMentalEffectName = "Sanity Effects";
        public const string DefaultPageName = "Page 1";

        public static readonly string TooManySkillsMessage = $"A card can have at most {MaxSkills} skills";
        public static readonly string SkillNameMessage = $"Skill names can be at most {MaxSkillNameLength} characters long";
        public static readonly string EffectLengthMessage = $"Skill text can be at most {MaxEffectLength} characters long";
        public const string DuplicateInputIdMessage = "Every skill must have a different input id";

        private static readonly Regex DataUrl = new(@"data:[^""'\s)]*", RegexOptions.Compiled);

        public static int EffectLength(string html) => DataUrl.Replace(html, "").Length;
    }

    public static class PageRules
    {
        public const int MaxPages = 6;
        public const int MaxNameLength = 40;
        public const int MinWidth = 900;
        public const int MaxWidth = 3200;
        public const int DefaultWidth = 1440;
        public const int MinHeight = 700;
        public const int MaxHeight = 3000;
        public const int DefaultHeight = 1000;
        public const double DefaultSplashScale = 1;

        public static readonly string PageCountMessage = $"A card must have between 1 and {MaxPages} pages";
        public static readonly string NameMessage = $"Page names must be 1 to {MaxNameLength} characters long";
        public const string DuplicatePageIdMessage = "Every page must have a different id";
        public const string UnknownSkillMessage = "A page can only show skills of its own card";
        public const string DuplicatePageSkillMessage = "A page can list each skill only once";
        public const string SplashArtModeMessage = "Splash art mode must be Beside, Background or Hidden";
        public const string LayoutMessage = "Card layout must be Horizontal or Vertical";
        public static readonly string WidthMessage = $"Card width must be between {MinWidth} and {MaxWidth}";
        public static readonly string HeightMessage = $"Card height must be between {MinHeight} and {MaxHeight}";
    }
}
