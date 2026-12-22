using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Server.Features.Post.DTO;
using Server.Features.Post.Service;
using Server.Features.SaveInfo;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Repository;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.SaveInfo
{
    public class SaveControllerTest
    {
        private readonly Guid _userId = Guid.NewGuid();
        private readonly Mock<ISaveService> _saves = new();
        private readonly Mock<IPostService> _posts = new();
        private readonly Mock<IAuthorizationService> _auth = new();
        private readonly Mock<IMapper> _mapper = new();

        public SaveControllerTest()
        {
            _posts.Setup(p => p.FindPostsBySave(It.IsAny<IReadOnlyCollection<Guid>>())).ReturnsAsync([]);
            Authorize(true);
        }

        private void Authorize(bool allowed) =>
            _auth.Setup(a => a.AuthorizeAsync(It.IsAny<ClaimsPrincipal>(), It.IsAny<object>(), "SameUser"))
                .ReturnsAsync(allowed ? AuthorizationResult.Success() : AuthorizationResult.Failed());

        private SaveController CreateController(string? sub = "") => new(_saves.Object, _posts.Object, _auth.Object, SaveTestData.IdMapper, SaveTestData.EgoMapper, _mapper.Object)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(sub == null ? [] : [new Claim(JwtRegisteredClaimNames.Sub, sub == "" ? _userId.ToString() : sub)])),
                },
            },
        };

        private Save StoredSave(Guid? owner = null) =>
            SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest()), owner ?? _userId);

        private static T Body<T>(ActionResult<ApiResponse<T>> result) =>
            Assert.IsType<ApiResponse<T>>(Assert.IsType<OkObjectResult>(result.Result).Value).Data!;

        [Fact]
        public async Task GetSavedInfo_AsksForTheSaveTypeInTheRoute()
        {
            var save = StoredSave();
            _saves.Setup(s => s.FindById(save.Id, SaveType.Identity, true)).ReturnsAsync(save);

            var body = Body(await CreateController().GetSavedInfo(SaveType.Identity, save.Id, true));

            Assert.Equal(save.Id, body.Id);
            Assert.Equal("Ishmael", Assert.IsType<SavedIDRequestDTO>(body.SaveInfo).Name);
        }

        [Fact]
        public async Task GetSavedInfo_ThrowsNotFound_WhenTheServiceFindsNoSaveOfThisType()
        {
            var ex = await Assert.ThrowsAsync<NotFoundException>(() => CreateController().GetSavedInfo(SaveType.Identity, Guid.NewGuid(), true));

            Assert.Equal(ApiErrors.SaveNotFound.Code, ex.ErrorCode);
        }

        [Fact]
        public async Task GetSavedInfo_ThrowsForbidden_WhenTheCallerDoesNotOwnTheSave()
        {
            var save = StoredSave(Guid.NewGuid());
            _saves.Setup(s => s.FindById(save.Id, SaveType.Identity, false)).ReturnsAsync(save);
            Authorize(false);

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateController().GetSavedInfo(SaveType.Identity, save.Id));
        }

        [Theory]
        [InlineData(10, 0, 10, 0)]
        [InlineData(0, -3, 1, 0)]
        [InlineData(500, 2, 100, 2)]
        public async Task GetSavedInfos_SearchesThisTypeWithClampedPaging(int limit, int page, int expectedLimit, int expectedPage)
        {
            SearchSaveParams? option = null;
            _saves.Setup(s => s.Find(It.IsAny<SearchSaveParams>())).Callback((SearchSaveParams o) => option = o).ReturnsAsync([]);

            await CreateController().GetSavedInfos(SaveType.Identity, _userId, "abc", page, limit);

            Assert.Equal((SaveType.Identity, _userId, "abc", expectedLimit, expectedPage), (option!.Type, option.UserId, option.Name, option.Limit, option.Page));
        }

        [Fact]
        public async Task GetSavedInfos_ListsPreviewsAndLinkedPosts_WithoutCardContents()
        {
            var save = StoredSave();
            var post = new PostModel { Id = Guid.NewGuid(), Title = "My build" };
            List<LinkedPostDTO> linked = [new() { Id = post.Id, Title = post.Title }];
            _saves.Setup(s => s.Find(It.IsAny<SearchSaveParams>())).ReturnsAsync([save]);
            _saves.Setup(s => s.Count(It.IsAny<SearchSaveParams>())).ReturnsAsync(42);
            _posts.Setup(p => p.FindPostsBySave(It.IsAny<IReadOnlyCollection<Guid>>())).ReturnsAsync(new Dictionary<Guid, List<PostModel>> { [save.Id] = [post] });
            _mapper.Setup(m => m.Map<List<LinkedPostDTO>>(It.Is<List<PostModel>>(l => l.Single() == post))).Returns(linked);

            var body = Body(await CreateController().GetSavedInfos(SaveType.Identity, _userId));

            Assert.Equal(42, body.Total);
            var item = Assert.Single(body.List);
            Assert.Equal(SaveTestData.PreviewUrl, item.PreviewImg);
            Assert.Null(item.SaveInfo);
            Assert.Equal(linked, item.LinkedPosts);
        }

        [Fact]
        public async Task GetSavedInfos_ThrowsForbidden_ForAnotherUsersList()
        {
            Authorize(false);

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateController().GetSavedInfos(SaveType.Identity, Guid.NewGuid()));
            _saves.Verify(s => s.Find(It.IsAny<SearchSaveParams>()), Times.Never);
        }

        [Fact]
        public async Task CreateSave_CreatesForTheTokenUser()
        {
            var request = SaveTestData.IdRequest();
            request.SaveInfo.ImageIds = new() { ["https://cdn.test/a.webp"] = Guid.NewGuid() };
            _saves.Setup(s => s.Create(It.IsAny<Save>(), request.SaveInfo.ImageIds)).ReturnsAsync((Save s, IReadOnlyDictionary<string, Guid> _) => s);

            var body = Body(await CreateController().CreateIdentitySave(request));

            Assert.Equal(request.Id, body.Id);
            _saves.Verify(s => s.Create(It.Is<Save>(save => save.UserId == _userId && save.Type == SaveType.Identity), request.SaveInfo.ImageIds), Times.Once);
        }

        [Fact]
        public async Task CreateSave_UpdatesInstead_WhenTheCallerAlreadyOwnsTheId()
        {
            var stored = StoredSave();
            var request = SaveTestData.IdRequest(stored.Id);
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            _saves.Setup(s => s.Update(It.IsAny<Save>(), It.IsAny<IReadOnlyDictionary<string, Guid>>(), null)).ReturnsAsync(stored);

            await CreateController().CreateIdentitySave(request);

            _saves.Verify(s => s.Create(It.IsAny<Save>(), It.IsAny<IReadOnlyDictionary<string, Guid>>()), Times.Never);
            _saves.Verify(s => s.Update(It.Is<Save>(save => save.Id == stored.Id), It.IsAny<IReadOnlyDictionary<string, Guid>>(), null), Times.Once);
        }

        [Fact]
        public async Task CreateSave_ThrowsForbidden_WhenTheIdBelongsToAnotherUser()
        {
            var stored = StoredSave(Guid.NewGuid());
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            Authorize(false);

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateController().CreateIdentitySave(SaveTestData.IdRequest(stored.Id)));
            _saves.Verify(s => s.Update(It.IsAny<Save>(), It.IsAny<IReadOnlyDictionary<string, Guid>>(), It.IsAny<DateTime?>()), Times.Never);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("not-a-guid")]
        public async Task CreateSave_ThrowsUnauthorized_WithoutAUserIdInTheToken(string? sub)
        {
            await Assert.ThrowsAsync<UnauthorizedException>(() => CreateController(sub).CreateIdentitySave(SaveTestData.IdRequest()));
        }

        [Fact]
        public async Task UpdateSave_PassesTheExpectedSaveTime()
        {
            var stored = StoredSave();
            var request = SaveTestData.IdRequest(stored.Id);
            request.ExpectedSaveTime = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            _saves.Setup(s => s.Update(It.IsAny<Save>(), It.IsAny<IReadOnlyDictionary<string, Guid>>(), request.ExpectedSaveTime)).ReturnsAsync(stored);

            var body = Body(await CreateController().UpdateIdentitySave(request));

            Assert.Equal(stored.Id, body.Id);
        }

        [Fact]
        public async Task UpdateSave_ThrowsNotFound_WhenTheSaveIsMissing()
        {
            await Assert.ThrowsAsync<NotFoundException>(() => CreateController().UpdateIdentitySave(SaveTestData.IdRequest()));
        }

        [Fact]
        public async Task DeleteSave_DeletesAndUnlinksPosts()
        {
            var stored = StoredSave();
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            _saves.Setup(s => s.Delete(stored.Id, SaveType.Identity)).ReturnsAsync(stored);

            await CreateController().DeleteSave(SaveType.Identity, stored.Id);

            _posts.Verify(p => p.UnlinkSave(stored.Id), Times.Once);
        }

        [Fact]
        public async Task DeleteSave_ThrowsForbidden_ForAnotherUsersSave()
        {
            var stored = StoredSave(Guid.NewGuid());
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            Authorize(false);

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateController().DeleteSave(SaveType.Identity, stored.Id));
            _saves.Verify(s => s.Delete(It.IsAny<Guid>(), It.IsAny<SaveType>()), Times.Never);
        }

        [Fact]
        public async Task RenameSave_RenamesAnOwnedSave()
        {
            var stored = StoredSave();
            _saves.Setup(s => s.FindById(stored.Id, SaveType.Identity, false)).ReturnsAsync(stored);
            _saves.Setup(s => s.Rename(stored.Id, SaveType.Identity, "New")).ReturnsAsync(stored);

            await CreateController().RenameSave(SaveType.Identity, stored.Id, new RenameSaveRequestDTO { Name = "New" });

            _saves.Verify(s => s.Rename(stored.Id, SaveType.Identity, "New"), Times.Once);
        }

        [Fact]
        public async Task GetSavedInfo_ReturnsAnEgoSaveWithItsEgoFields()
        {
            var save = SaveTestData.StoredSave(SaveTestData.EgoMapper.ToSave(SaveTestData.EgoRequest()), _userId);
            _saves.Setup(s => s.FindById(save.Id, SaveType.Ego, true)).ReturnsAsync(save);

            var body = Body(await CreateController().GetSavedInfo(SaveType.Ego, save.Id, true));

            Assert.Equal(4, Assert.IsType<SavedEgoRequestDTO>(body.SaveInfo).SinCost.Envy);
            _saves.Verify(s => s.FindById(It.IsAny<Guid>(), SaveType.Identity, It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task CreateEgoSave_CreatesAnEgoSave()
        {
            var request = SaveTestData.EgoRequest();
            _saves.Setup(s => s.Create(It.IsAny<Save>(), It.IsAny<IReadOnlyDictionary<string, Guid>>())).ReturnsAsync((Save s, IReadOnlyDictionary<string, Guid> _) => s);

            await CreateController().CreateEgoSave(request);

            _saves.Verify(s => s.FindById(request.Id, SaveType.Ego, false), Times.Once);
            _saves.Verify(s => s.Create(It.Is<Save>(save => save.Type == SaveType.Ego), It.IsAny<IReadOnlyDictionary<string, Guid>>()), Times.Once);
        }

        [Fact]
        public async Task UpdateEgoSave_LooksForAnEgoSave()
        {
            await Assert.ThrowsAsync<NotFoundException>(() => CreateController().UpdateEgoSave(SaveTestData.EgoRequest()));

            _saves.Verify(s => s.FindById(It.IsAny<Guid>(), SaveType.Ego, false), Times.Once);
        }
    }
}
