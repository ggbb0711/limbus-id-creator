namespace Server.Shared.CloudStorage.Service
{
    public record PresignedPost(string Url, IReadOnlyDictionary<string, string> Fields);

    public interface IImageStorage
    {
        Task<PresignedPost> CreatePresignedPost(string objectKey, long maxBytes);
        Task<bool> IsWebpObject(string objectKey);
        Task MarkClaimed(string objectKey);
        string PublicUrlOf(string objectKey);
    }
}
