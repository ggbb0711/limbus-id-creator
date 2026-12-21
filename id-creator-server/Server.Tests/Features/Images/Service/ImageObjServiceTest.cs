using Moq;
using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Features.Images.Service;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Model;

namespace Server.Tests.Features.Images.Service
{
    public class ImageObjServiceTest
    {
        private readonly Mock<IImageObjRepository> _repository = new();
        private readonly Mock<IDeleteService> _delete = new();

        private ImageObjService Service => new(_repository.Object, _delete.Object);

        private void Unreferenced(params ImageObj[] images) =>
            _repository.Setup(r => r.FindUnreferenced(It.IsAny<DateTime>(), 500)).ReturnsAsync([.. images]);

        private void DeleteRunsBeforeCommit() =>
            _repository.Setup(r => r.DeleteIfUnreferenced(It.IsAny<ImageObj>(), It.IsAny<Func<Task>>()))
                .Returns(async (ImageObj _, Func<Task> beforeCommit) => { await beforeCommit(); return true; });

        [Fact]
        public async Task DeleteUnreferencedImages_DeletesTheStoredObjectBeforeCommittingTheRowDelete()
        {
            var image = new ImageObj { Id = Guid.NewGuid(), StorageKey = "img/a.webp" };
            Unreferenced(image);
            DeleteRunsBeforeCommit();

            Assert.Equal(1, await Service.DeleteUnreferencedImages());

            _delete.Verify(d => d.Delete("img/a.webp"), Times.Once);
        }

        [Fact]
        public async Task DeleteUnreferencedImages_DropsAnExternalRowWithoutCallingStorage()
        {
            Unreferenced(new ImageObj { Id = Guid.NewGuid(), SourceUrl = "/Images/a.webp" });
            DeleteRunsBeforeCommit();

            Assert.Equal(1, await Service.DeleteUnreferencedImages());

            _delete.Verify(d => d.Delete(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task DeleteUnreferencedImages_KeepsGoing_WhenOneDeleteFails()
        {
            var failing = new ImageObj { Id = Guid.NewGuid(), StorageKey = "img/fail.webp" };
            var raced = new ImageObj { Id = Guid.NewGuid(), StorageKey = "img/raced.webp" };
            var next = new ImageObj { Id = Guid.NewGuid(), StorageKey = "img/next.webp" };
            Unreferenced(failing, raced, next);
            DeleteRunsBeforeCommit();
            _repository.Setup(r => r.DeleteIfUnreferenced(raced, It.IsAny<Func<Task>>())).ReturnsAsync(false);
            _delete.Setup(d => d.Delete("img/fail.webp")).ThrowsAsync(new InvalidOperationException("S3 down"));

            Assert.Equal(1, await Service.DeleteUnreferencedImages());

            _delete.Verify(d => d.Delete("img/next.webp"), Times.Once);
        }

        [Fact]
        public async Task MarkUploaded_PointsTheRowAtItsKeyAndStoresIt()
        {
            var image = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "data:image/png;base64,AAAA", Status = ImageStatus.Pending };

            await Service.MarkUploaded(image, image.Id.ToString());

            Assert.Equal(image.Id.ToString(), image.StorageKey);
            Assert.Null(image.SourceUrl);
            Assert.Equal(ImageStatus.Stored, image.Status);
            _repository.Verify(r => r.SaveOrDetach(image), Times.Once);
        }
    }
}
