using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Amazon.S3.Transfer;
using Server.Features.Images;
using Server.Shared.Config;

namespace Server.Shared.CloudStorage.Service
{
    public class AWSS3Service : IUploadService, IDeleteService, IImageStorage
    {
        private readonly IAmazonS3 _amazonS3Client;
        private readonly ITransferUtility _transferUtility;
        private readonly string AWS_S3_BUCKET_NAME;
        private readonly string? _publicHost;
        public AWSS3Service(EnvironmentVariables env){
            var AWS_ACCESS_KEY = env.AwsAccessKey;
            var AWS_SECRET_KEY = env.AwsSecretKey;
            var credentials = new BasicAWSCredentials(AWS_ACCESS_KEY, AWS_SECRET_KEY);
            var config = new AmazonS3Config()
            {
                RegionEndpoint = RegionEndpoint.USEast1
            };

            _amazonS3Client = new AmazonS3Client(credentials, config);
            _transferUtility = new TransferUtility(_amazonS3Client);
            AWS_S3_BUCKET_NAME = env.AwsS3BucketName;
            _publicHost = env.AwsS3PublicHost;
        }

        public AWSS3Service(IAmazonS3 amazonS3Client, ITransferUtility transferUtility, string bucketName, string? publicHost = null)
        {
            _amazonS3Client = amazonS3Client;
            _transferUtility = transferUtility;
            AWS_S3_BUCKET_NAME = bucketName;
            _publicHost = publicHost;
        }

        public async Task Delete(string publicId)
        {
            await _amazonS3Client.DeleteObjectAsync(AWS_S3_BUCKET_NAME, publicId);
        }

        public async Task<string> Upload(byte[] file, string fileName)
        {
            using var stream = new MemoryStream(file);
            var uploadRequest = new TransferUtilityUploadRequest
            {
                InputStream = stream,
                BucketName = AWS_S3_BUCKET_NAME,
                ContentType = "image/webp",
                Key = fileName
            };

            await _transferUtility.UploadAsync(uploadRequest);
            return PublicUrlOf(fileName);
        }

        private const string StateTagKey = "state";
        private const string PendingTagValue = "pending";
        private const string ClaimedTagValue = "claimed";
        private const string PendingTagXml = $"<Tagging><TagSet><Tag><Key>{StateTagKey}</Key><Value>{PendingTagValue}</Value></Tag></TagSet></Tagging>";

        private string PublicHost => string.IsNullOrWhiteSpace(_publicHost)
            ? $"{AWS_S3_BUCKET_NAME}.s3.{_amazonS3Client.Config.RegionEndpoint.SystemName}.amazonaws.com"
            : _publicHost;

        public string PublicUrlOf(string objectKey) => $"https://{PublicHost}/{objectKey}";

        public async Task<PresignedPost> CreatePresignedPost(string objectKey, long maxBytes)
        {
            var fields = new Dictionary<string, string>
            {
                ["Content-Type"] = ImageUploadRules.ContentType,
                ["Cache-Control"] = ImageUploadRules.CacheControl,
                ["tagging"] = PendingTagXml,
            };
            var request = new CreatePresignedPostRequest
            {
                BucketName = AWS_S3_BUCKET_NAME,
                Key = objectKey,
                Expires = DateTime.UtcNow.Add(ImageUploadRules.PresignExpiry),
                Fields = fields,
                Conditions =
                [
                    .. fields.Select(field => S3PostCondition.ExactMatch(field.Key, field.Value)),
                    S3PostCondition.ContentLengthRange(1, maxBytes),
                ],
            };
            var response = await _amazonS3Client.CreatePresignedPostAsync(request);
            return new PresignedPost(response.Url, response.Fields);
        }

        public async Task<bool> IsWebpObject(string objectKey)
        {
            try
            {
                using var response = await _amazonS3Client.GetObjectAsync(new GetObjectRequest
                {
                    BucketName = AWS_S3_BUCKET_NAME,
                    Key = objectKey,
                    ByteRange = new ByteRange(0, 11),
                });
                var header = new byte[12];
                await response.ResponseStream.ReadExactlyAsync(header);
                return header.AsSpan(0, 4).SequenceEqual("RIFF"u8) && header.AsSpan(8, 4).SequenceEqual("WEBP"u8);
            }
            catch (System.Exception ex) when (ex is AmazonS3Exception or EndOfStreamException)
            {
                return false;
            }
        }

        public async Task MarkClaimed(string objectKey)
        {
            await _amazonS3Client.PutObjectTaggingAsync(new PutObjectTaggingRequest
            {
                BucketName = AWS_S3_BUCKET_NAME,
                Key = objectKey,
                Tagging = new Tagging { TagSet = [new Tag { Key = StateTagKey, Value = ClaimedTagValue }] },
            });
        }

        public async Task<string> Upload(string url, string fileName)
        {
            var byteData = await new HttpClient().GetByteArrayAsync(url);
            return await Upload(byteData, fileName);
        }

        public async Task<string> Upload(IFormFile file, string fileName)
        {
            var byteData = await FileHelper.ConvertToByteArray(file);
            return await Upload(byteData, fileName);
        }
    }
}
