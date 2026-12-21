using System.Text.RegularExpressions;

namespace Server.Features.Images
{
    public class FileHelper
    {
        public const string Base64PngPrefix = "data:image/png;base64,";

        public static bool IsBase64Png(string url) => IsBase64String(url.Replace(Base64PngPrefix, ""));

        public static bool IsHttpUrl(string url)
        {
            return Uri.TryCreate(url, UriKind.Absolute, out var uri)
                && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
        }

        public static async Task<byte[]> ConvertToByteArray(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return [];
            }

            using var memoryStream = new MemoryStream();
            await file.CopyToAsync(memoryStream);
            return memoryStream.ToArray();
        }

        private static bool IsBase64String(string base64)
        {
            if (string.IsNullOrEmpty(base64))
            {
                return false;
            }


            // Base64 strings must be divisible by 4
            if (base64.Length % 4 != 0)
            {
                return false;
            }

            // Check if the string matches the base64 pattern
            string base64Pattern = @"^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$";
            if (!Regex.IsMatch(base64, base64Pattern))
            {
                return false;
            }

            try
            {
                Convert.FromBase64String(base64);
                return true;
            }
            catch (FormatException)
            {
                return false;
            }
        }
    }
}
