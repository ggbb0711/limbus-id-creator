using Server.Features.Images.Enum;

namespace Server.Features.Images
{
    public static class ImageUploadRules
    {
        public const string ContentType = "image/webp";
        public const string CacheControl = "public, max-age=31536000, immutable";
        public const string StaticImagePrefix = "/Images/";
        public const int MaxItemsPerRequest = 50;
        public const int MaxUnclaimedPerUser = 100;
        public const int RequestsPerHour = 60;
        public const string RateLimitPolicy = "image-uploads";
        public static readonly TimeSpan PresignExpiry = TimeSpan.FromMinutes(5);
        public static readonly TimeSpan UnclaimedExpiry = TimeSpan.FromHours(24);
        public static readonly TimeSpan SweepGrace = TimeSpan.FromHours(1);
        public static readonly TimeSpan ReusableUnclaimedAge = UnclaimedExpiry - TimeSpan.FromHours(1);

        public static long MaxBytes(ImagePurpose purpose) => purpose switch
        {
            ImagePurpose.SplashArt => 2 * 1024 * 1024,
            ImagePurpose.UserIcon => 256 * 1024,
            _ => 512 * 1024,
        };

        public static string ObjectKeyOf(Guid imageId) => $"img/{imageId}.webp";
    }
}
