using System.Text.Json;
using Moq;
using Server.Features.Images.Enum;
using Server.Features.Post.DTO;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Model;
using Server.Shared.Model.Interface;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Post.Service
{
    public class PostCardBuilderTest
    {
        private readonly Mock<ISaveService> _saves = new();

        private PostCardBuilder CreateBuilder() => new(_saves.Object, SaveTestData.IdMapper, SaveTestData.EgoMapper);

        private Save IdSave(Guid userId)
        {
            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest()), userId);
            _saves.Setup(s => s.FindById(save.Id, SaveType.Identity, true)).ReturnsAsync(save);
            return save;
        }

        private Save EgoSave(Guid userId)
        {
            var save = SaveTestData.StoredSave(SaveTestData.EgoMapper.ToSave(SaveTestData.EgoRequest()), userId);
            _saves.Setup(s => s.FindById(save.Id, SaveType.Ego, true)).ReturnsAsync(save);
            return save;
        }

        [Fact]
        public async Task BuildAsync_CopiesEachSaveInRequestOrder()
        {
            var userId = Guid.NewGuid();
            var id = IdSave(userId);
            var ego = EgoSave(userId);

            var cards = await CreateBuilder().BuildAsync(userId,
            [
                new PostCardRequestDTO { SaveId = ego.Id, Type = SaveType.Ego },
                new PostCardRequestDTO { SaveId = id.Id, Type = SaveType.Identity },
            ]);

            Assert.Equal([0, 1], cards.Select(c => c.Position));
            Assert.Equal([SaveType.Ego, SaveType.Identity], cards.Select(c => c.Type));
            Assert.Equal([ego.Id, id.Id], cards.Select(c => c.SaveId!.Value));
            Assert.All(cards, card => Assert.Equal(SaveTestData.PreviewUrl, card.Preview!.Url));
            var idJson = JsonDocument.Parse(cards[1].SaveInfo).RootElement;
            Assert.Equal("Ishmael", idJson.GetProperty("name").GetString());
            Assert.Equal("Vertical", idJson.GetProperty("pages")[0].GetProperty("layout").GetString());
            Assert.Equal(5, idJson.GetProperty("skillDetails").GetArrayLength());
            Assert.Equal("WAW", JsonDocument.Parse(cards[0].SaveInfo).RootElement.GetProperty("egoLevel").GetString());
        }

        [Fact]
        public async Task BuildAsync_LinksEveryImageTheCardShowsOnce()
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId);
            save.Card!.SinnerIcon = save.Card.SplashArt;

            var card = Assert.Single(await CreateBuilder().BuildAsync(userId, [new PostCardRequestDTO { SaveId = save.Id, Type = SaveType.Identity }]));

            var expected = save.Card.ImagesOf().Select(image => image.Image.Id).Distinct().Order();
            Assert.Equal(expected, card.Images.Select(link => link.ImageObjId).Order());
            Assert.Equal(save.Card.Pages.Single().PreviewId, card.PreviewId);
        }

        [Fact]
        public async Task BuildAsync_ThrowsNotFound_WhenTheSaveIsMissing()
        {
            await Assert.ThrowsAsync<NotFoundException>(() => CreateBuilder().BuildAsync(Guid.NewGuid(),
                [new PostCardRequestDTO { SaveId = Guid.NewGuid(), Type = SaveType.Identity }]));
        }

        [Fact]
        public async Task BuildAsync_ThrowsForbidden_WhenTheSaveBelongsToAnotherUser()
        {
            var save = IdSave(Guid.NewGuid());

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateBuilder().BuildAsync(Guid.NewGuid(),
                [new PostCardRequestDTO { SaveId = save.Id, Type = SaveType.Identity }]));
        }

        [Fact]
        public async Task BuildAsync_ThrowsConflict_WhenAnImageIsStillPending()
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId);
            save.Card!.SplashArt!.Status = ImageStatus.Pending;

            var error = await Assert.ThrowsAsync<ConflictException>(() => CreateBuilder().BuildAsync(userId,
                [new PostCardRequestDTO { SaveId = save.Id, Type = SaveType.Identity }]));
            Assert.Equal(ApiErrors.SaveImagesPending.Code, error.ErrorCode);
        }

        [Fact]
        public async Task BuildAsync_ThrowsBadRequest_WhenTheSaveHasNoPreview()
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId);
            save.Card!.Pages.Single().Preview = null;

            var error = await Assert.ThrowsAsync<BadRequestException>(() => CreateBuilder().BuildAsync(userId,
                [new PostCardRequestDTO { SaveId = save.Id, Type = SaveType.Identity }]));
            Assert.Equal(ApiErrors.SavePreviewMissing.Code, error.ErrorCode);
        }
    }
}
