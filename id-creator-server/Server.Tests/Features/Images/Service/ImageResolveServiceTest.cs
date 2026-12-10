using Moq;
using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Features.Images.Service;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Database;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using Server.Shared.Model.Interface;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Images.Service
{
    public class ImageResolveServiceTest
    {
        private static readonly Guid UserId = Guid.NewGuid();
        private readonly ServerDbContext _db = MockDatabase.CreateDbConnection();
        private readonly Mock<IImageStorage> _storage = new();

        public ImageResolveServiceTest()
        {
            _storage.Setup(s => s.IsWebpObject(It.IsAny<string>())).ReturnsAsync(true);
        }

        private ImageResolveService Service => new(new ImageObjRepository(_db), _storage.Object);

        private ImageObj AddFile(ImageStatus status = ImageStatus.Issued, Guid? ownerId = null, long size = 100, DateTime? createdAt = null)
        {
            var image = new ImageObj
            {
                Id = Guid.NewGuid(),
                StorageKey = $"img/{Guid.NewGuid()}.webp",
                OwnerId = ownerId ?? UserId,
                Size = size,
                Status = status,
                CreatedAt = createdAt ?? DateTime.UtcNow,
            };
            _db.ImageObjs.Add(image);
            _db.SaveChanges();
            return image;
        }

        private static async Task AssertRejected(Func<Task> resolve)
        {
            var error = await Assert.ThrowsAsync<BadRequestException>(resolve);
            Assert.Equal(ApiErrors.ImageNotUploaded.Code, error.ErrorCode);
        }

        [Fact]
        public async Task ResolveFile_StoresAndTagsTheUsersFreshUpload()
        {
            var file = AddFile();

            var resolved = await Service.ResolveFile(UserId, file.Id, ImagePurpose.SkillImage);

            Assert.Same(file, resolved);
            Assert.Equal(ImageStatus.Stored, resolved.Status);
            _storage.Verify(s => s.MarkClaimed(file.StorageKey!), Times.Once);
        }

        [Fact]
        public async Task ResolveFile_RejectsAnotherUsersUpload() =>
            await AssertRejected(() => Service.ResolveFile(UserId, AddFile(ownerId: Guid.NewGuid()).Id, ImagePurpose.SkillImage));

        [Fact]
        public async Task ResolveFile_RejectsAnExpiredUpload() =>
            await AssertRejected(() => Service.ResolveFile(UserId, AddFile(createdAt: DateTime.UtcNow.AddHours(-25)).Id, ImagePurpose.SkillImage));

        [Fact]
        public async Task ResolveFile_RejectsAnUploadThatIsNotWebp()
        {
            var file = AddFile();
            _storage.Setup(s => s.IsWebpObject(file.StorageKey!)).ReturnsAsync(false);

            await AssertRejected(() => Service.ResolveFile(UserId, file.Id, ImagePurpose.SkillImage));
            _storage.Verify(s => s.MarkClaimed(It.IsAny<string>()), Times.Never);
        }

        [Theory]
        [InlineData(ImageStatus.Issued)]
        [InlineData(ImageStatus.Stored)]
        public async Task ResolveFile_RejectsAFileLargerThanTheSlotAllows(ImageStatus status) =>
            await AssertRejected(() => Service.ResolveFile(UserId, AddFile(status, size: 300 * 1024).Id, ImagePurpose.UserIcon));

        [Fact]
        public async Task ResolveFile_RejectsAnUnknownId() =>
            await AssertRejected(() => Service.ResolveFile(UserId, Guid.NewGuid(), ImagePurpose.SkillImage));

        [Fact]
        public async Task ResolveFile_AcceptsAStoredFileOfAnyUserWithoutTouchingStorage()
        {
            var file = AddFile(ImageStatus.Stored, ownerId: Guid.NewGuid(), createdAt: DateTime.UtcNow.AddDays(-30));

            Assert.Same(file, await Service.ResolveFile(UserId, file.Id, ImagePurpose.SkillImage));
            _storage.Verify(s => s.IsWebpObject(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task ResolveSlots_SwapsEachPlaceholderForItsFile_AndSharesOneRowPerStaticPath()
        {
            var file = AddFile();
            ImageObj? splash = null;
            ImageObj? first = null;
            ImageObj? second = null;
            SavedImage Slot(string url, ImagePurpose purpose, Action<ImageObj> assign) => new(new ImageObj { SourceUrl = url }, purpose, assign);
            var service = Service;

            await service.ResolveSlots(UserId,
            [
                Slot("https://bucket/a.webp", ImagePurpose.SplashArt, image => splash = image),
                Slot("/Images/sinner-icon/Yi_Sang_Icon.webp", ImagePurpose.SinnerIcon, image => first = image),
                Slot("/Images/sinner-icon/Yi_Sang_Icon.webp", ImagePurpose.SinnerIcon, image => second = image),
            ], new Dictionary<string, Guid> { ["https://bucket/a.webp"] = file.Id });
            await _db.SaveChangesAsync();

            Assert.Same(file, splash);
            Assert.Same(first, second);
            Assert.Single(_db.ImageObjs.Where(i => i.SourceUrl == "/Images/sinner-icon/Yi_Sang_Icon.webp"));
        }

        [Theory]
        [InlineData("https://elsewhere.example/a.webp")]
        [InlineData("data:image/png;base64,AAAA")]
        [InlineData("Images/no-leading-slash.webp")]
        public async Task ResolveSlots_RejectsAUrlWithoutAnUploadedId(string url) =>
            await AssertRejected(() => Service.ResolveSlots(UserId,
                [new SavedImage(new ImageObj { SourceUrl = url }, ImagePurpose.SkillImage, _ => { })],
                new Dictionary<string, Guid>()));
    }
}
