using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Server.Features.Post
{
    public static class PostRules
    {
        public const int MaxSaves = 8;
        public const int MaxSlides = 16;
        public const int CodeLength = 10;
        public const int MaxSlugLength = 60;
        public const string CodeAlphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

        public static readonly string SaveCountMessage = $"A post must have between 1 and {MaxSaves} saves";
        public static readonly string SlideCountMessage = $"A post can have at most {MaxSlides} slides";
        public const string DuplicateSaveMessage = "Each save can only be added once";
        public const string DuplicateSlideMessage = "Each page can only be shown once";
        public const string SlideSaveMessage = "Each slide must show a page of a save in the post";

        private static readonly Regex NotSlugCharacters = new("[^a-z0-9]+", RegexOptions.Compiled);

        public static string NewCode() => RandomNumberGenerator.GetString(CodeAlphabet, CodeLength);

        public static string Slug(string title)
        {
            var words = NotSlugCharacters.Split(WithoutAccents(title).ToLowerInvariant()).Where(word => word.Length > 0);
            var slug = new StringBuilder();
            foreach (var word in words)
            {
                var length = slug.Length == 0 ? word.Length : slug.Length + 1 + word.Length;
                if (length > MaxSlugLength)
                {
                    if (slug.Length == 0) slug.Append(word[..MaxSlugLength]);
                    break;
                }
                if (slug.Length > 0) slug.Append('-');
                slug.Append(word);
            }
            return slug.ToString();
        }

        private static string WithoutAccents(string text) =>
            string.Concat(text.Normalize(NormalizationForm.FormD)
                .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark));
    }
}
