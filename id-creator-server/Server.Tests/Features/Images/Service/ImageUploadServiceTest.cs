using Moq;
using Server.Features.Images;
using Server.Features.Images.DTO;
using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Features.Images.Service;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Database;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Images.Service
{
    public class ImageUploadServiceTest
    {
        private static readonly Guid UserId = Guid.NewGuid();
        private static readonly string Sha = new('a', 64);
        private readonly ServerDbContext _db = MockDatabase.CreateDbConnection();
        private readonly Mock<IImageStorage> _storage = new();

        public ImageUploadServiceTest()
        {
            _storage.Setup(s => s.CreatePresignedPost(It.IsAny<string>(), It.IsAny<long>()))
                .ReturnsAsync((string key, long _) => new PresignedPost("https://bucket", new Dictionary<string, string> { ["key"] = key }));
            _storage.Setup(s => s.IsWebpObject(It.IsAny<string>())).ReturnsAsync(true);
        }

        private ImageUploadService Service => new(new ImageObjRepository(_db), _storage.Object);

        private static UploadItemDTO Item(ImagePurpose purpose = ImagePurpose.SkillImage, long size = 100) =>
            new() { Purpose = purpose, Size = size, Sha256 = Sha };

        private ImageObj AddFile(ImageStatus status, DateTime? createdAt = null, long size = 100)
        {
            var image = new ImageObj
            {
                Id = Guid.NewGuid(),
                StorageKey = $"img/{Guid.NewGuid()}.webp",
                OwnerId = UserId,
                Sha256 = Sha,
                Size = size,
                Status = status,
                CreatedAt = createdAt ?? DateTime.UtcNow,
            };
            _db.ImageObjs.Add(image);
            _db.SaveChanges();
            return image;
        }

        private void Reference(ImageObj image)
        {
            _db.PostCardImages.Add(new PostCardImage { PostCardId = Guid.NewGuid(), ImageObjId = image.Id, Image = image });
            _db.SaveChanges();
        }

        [Fact]
        public async Task CreateUploads_IssuesAFileRowAndAnExactSizeSignedUpload()
        {
            var ticket = Assert.Single(await Service.CreateUploads(UserId, [Item(size: 1234)]));

            var file = Assert.Single(_db.ImageObjs);
            Assert.Equal(ticket.FileId, file.Id);
            Assert.Equal(ImageStatus.Issued, file.Status);
            Assert.Equal(UserId, file.OwnerId);
            Assert.Equal(1234, file.Size);
            Assert.Equal(ImageUploadRules.ObjectKeyOf(file.Id), file.StorageKey);
            Assert.False(ticket.Reused);
            _storage.Verify(s => s.CreatePresignedPost(file.StorageKey!, 1234), Times.Once);
        }

        [Fact]
        public async Task CreateUploads_ReusesAReferencedStoredFileWithTheSameHash()
        {
            var stored = AddFile(ImageStatus.Stored, DateTime.UtcNow.AddDays(-3));
            Reference(stored);

            var ticket = Assert.Single(await Service.CreateUploads(UserId, [Item()]));

            Assert.True(ticket.Reused);
            Assert.Equal(stored.Id, ticket.FileId);
            Assert.Single(_db.ImageObjs);
        }

        [Fact]
        public async Task CreateUploads_DoesNotReuseAStoredFileNothingReferences()
        {
            AddFile(ImageStatus.Stored);

            var ticket = Assert.Single(await Service.CreateUploads(UserId, [Item()]));

            Assert.False(ticket.Reused);
            Assert.Equal(2, _db.ImageObjs.Count());
        }

        [Fact]
        public async Task CreateUploads_ReusesAFreshIssuedFileAlreadyInStorage()
        {
            var issued = AddFile(ImageStatus.Issued);

            var ticket = Assert.Single(await Service.CreateUploads(UserId, [Item()]));

            Assert.True(ticket.Reused);
            Assert.Equal(issued.Id, ticket.FileId);
        }

        [Fact]
        public async Task CreateUploads_DoesNotReuseAnIssuedFileThatNeverReachedStorage()
        {
            var issued = AddFile(ImageStatus.Issued);
            _storage.Setup(s => s.IsWebpObject(issued.StorageKey!)).ReturnsAsync(false);

            Assert.False(Assert.Single(await Service.CreateUploads(UserId, [Item()])).Reused);
        }

        [Fact]
        public async Task CreateUploads_DoesNotReuseAFileTooLargeForTheSlot()
        {
            var stored = AddFile(ImageStatus.Stored, size: 300 * 1024);
            Reference(stored);

            Assert.False(Assert.Single(await Service.CreateUploads(UserId, [Item(ImagePurpose.UserIcon)])).Reused);
        }

        [Fact]
        public async Task CreateUploads_RejectsOnceTheUserHasTooManyPendingUploads()
        {
            _storage.Setup(s => s.IsWebpObject(It.IsAny<string>())).ReturnsAsync(false);
            for (var i = 0; i < ImageUploadRules.MaxUnclaimedPerUser; i++) AddFile(ImageStatus.Issued);

            var error = await Assert.ThrowsAsync<ConflictException>(() => Service.CreateUploads(UserId, [Item()]));
            Assert.Equal(ApiErrors.TooManyPendingUploads.Code, error.ErrorCode);
        }
    }
}
