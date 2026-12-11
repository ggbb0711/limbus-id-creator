using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using Server.Features.Images.Background;
using Server.Features.Images.Enum;
using Server.Features.Images.Service;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Model;

namespace Server.Tests.Features.Images.Background
{
    public class UploadImagesBackgroundServiceTest
    {
        private static Task InvokeDoWork(UploadImagesBackgroundService service, IServiceProvider services)
        {
            var method = typeof(UploadImagesBackgroundService)
                .GetMethod("DoWork", BindingFlags.NonPublic | BindingFlags.Instance)!;
            return (Task)method.Invoke(service, [services])!;
        }

        private static (Mock<IUploadService> Upload, Mock<IImageObjService> Images, IServiceProvider Provider) Setup(params ImageObj[] pending)
        {
            var uploadService = new Mock<IUploadService>();
            var imageObjService = new Mock<IImageObjService>();
            imageObjService.Setup(s => s.GetImagesByStatus(ImageStatus.Pending, 500)).ReturnsAsync([.. pending]);
            var provider = new ServiceCollection()
                .AddSingleton(uploadService.Object)
                .AddSingleton(imageObjService.Object)
                .BuildServiceProvider();
            return (uploadService, imageObjService, provider);
        }

        [Fact]
        public async Task DoWork_UploadsABase64ImageUnderItsIdAndStoresThatKey()
        {
            var bytes = "pending-image-content"u8.ToArray();
            var image = new ImageObj { Id = Guid.NewGuid(), Status = ImageStatus.Pending, SourceUrl = "data:image/png;base64," + Convert.ToBase64String(bytes) };
            var (upload, images, provider) = Setup(image);

            await InvokeDoWork(new UploadImagesBackgroundService(provider), provider);

            upload.Verify(s => s.Upload(It.Is<byte[]>(b => b.SequenceEqual(bytes)), image.Id.ToString()), Times.Once);
            images.Verify(s => s.MarkUploaded(image, image.Id.ToString()), Times.Once);
        }

        [Fact]
        public async Task DoWork_MarksAPendingImageThatIsNotBase64StoredWithoutUploading()
        {
            var image = new ImageObj { Id = Guid.NewGuid(), Status = ImageStatus.Pending, SourceUrl = "https://example.com/already-hosted.png" };
            var (upload, images, provider) = Setup(image);

            await InvokeDoWork(new UploadImagesBackgroundService(provider), provider);

            upload.Verify(s => s.Upload(It.IsAny<byte[]>(), It.IsAny<string>()), Times.Never);
            images.Verify(s => s.MarkUploaded(It.IsAny<ImageObj>(), It.IsAny<string>()), Times.Never);
            images.Verify(s => s.MarkStored(image), Times.Once);
        }

        [Fact]
        public async Task DoWork_KeepsGoing_WhenOneUploadFails()
        {
            ImageObj Pending() => new() { Id = Guid.NewGuid(), Status = ImageStatus.Pending, SourceUrl = "data:image/png;base64," + Convert.ToBase64String([1, 2, 3]) };
            var failing = Pending();
            var next = Pending();
            var (upload, images, provider) = Setup(failing, next);
            upload.Setup(s => s.Upload(It.IsAny<byte[]>(), failing.Id.ToString())).ThrowsAsync(new InvalidOperationException("S3 down"));

            await InvokeDoWork(new UploadImagesBackgroundService(provider), provider);

            images.Verify(s => s.MarkUploaded(failing, It.IsAny<string>()), Times.Never);
            images.Verify(s => s.MarkUploaded(next, next.Id.ToString()), Times.Once);
        }
    }
}
