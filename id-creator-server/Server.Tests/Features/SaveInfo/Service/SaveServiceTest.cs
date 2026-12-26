using System.Linq.Expressions;
using Moq;
using Server.Features.Images.Enum;
using Server.Features.Images.Service;
using Server.Features.SaveInfo;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Repository;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

using Server.Tests.Shared;

namespace Server.Tests.Features.SaveInfo.Service
{
    public class SaveServiceTest
    {
        private static readonly IReadOnlyDictionary<string, Guid> ImageIds = new Dictionary<string, Guid> { ["https://img/a.webp"] = Guid.NewGuid() };
        private readonly Mock<ISaveRepository> _repository = new();
        private readonly Mock<IImageResolveService> _resolver = new();

        private static readonly DateTime Now = new(2026, 12, 22, 3, 0, 0, DateTimeKind.Utc);

        private SaveService CreateService() => new(_repository.Object, _resolver.Object, new FixedClock(Now));

        private static Save NewSave(Guid userId, Guid? id = null)
        {
            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(id));
            save.UserId = userId;
            return save;
        }

        private void SetSaveCount(int count) =>
            _repository.Setup(r => r.CountAsync(It.IsAny<Expression<Func<Save, bool>>>())).ReturnsAsync(count);

        [Fact]
        public async Task Create_ResolvesEveryImageSlotWithItsPurpose_ThenSaves()
        {
            var save = NewSave(Guid.NewGuid());
            SetSaveCount(0);
            List<ImagePurpose> purposes = [];
            _resolver.Setup(r => r.ResolveSlots(save.UserId, It.IsAny<IEnumerable<SavedImage>>(), ImageIds))
                .Callback((Guid _, IEnumerable<SavedImage> slots, IReadOnlyDictionary<string, Guid> _) => purposes = [.. slots.Select(slot => slot.Purpose)])
                .Returns(Task.CompletedTask);
            _repository.Setup(r => r.AddAsync(save)).ReturnsAsync(save);

            var result = await CreateService().Create(save, ImageIds);

            Assert.Same(save, result);
            Assert.Equal(
                [ImagePurpose.Thumbnail, ImagePurpose.SplashArt, ImagePurpose.SinnerIcon, ImagePurpose.SkillImage, ImagePurpose.CustomEffectImage],
                purposes);
            Assert.Equal(Now, result.SaveTime);
            _repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Theory]
        [InlineData(SaveRules.MaxSavesPerUser - 1, true)]
        [InlineData(SaveRules.MaxSavesPerUser, false)]
        [InlineData(SaveRules.MaxSavesPerUser + 10, false)]
        public async Task Create_AllowsAtMostTheSaveLimitPerUser(int existing, bool allowed)
        {
            var save = NewSave(Guid.NewGuid());
            SetSaveCount(existing);
            _repository.Setup(r => r.AddAsync(save)).ReturnsAsync(save);

            var create = () => CreateService().Create(save, ImageIds);

            if (allowed) await create();
            else Assert.Equal(ApiErrors.SaveLimitReached.Code, (await Assert.ThrowsAsync<ConflictException>(create)).ErrorCode);
            _repository.Verify(r => r.AddAsync(save), allowed ? Times.Once() : Times.Never());
        }

        [Fact]
        public async Task Create_SavesNothing_WhenAnImageCannotBeResolved()
        {
            SetSaveCount(0);
            _resolver.Setup(r => r.ResolveSlots(It.IsAny<Guid>(), It.IsAny<IEnumerable<SavedImage>>(), It.IsAny<IReadOnlyDictionary<string, Guid>>()))
                .ThrowsAsync(new BadRequestException(ApiErrors.ImageNotUploaded));

            await Assert.ThrowsAsync<BadRequestException>(() => CreateService().Create(NewSave(Guid.NewGuid()), ImageIds));

            _repository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Theory]
        [InlineData(SaveType.Identity, true)]
        [InlineData(SaveType.Ego, false)]
        public async Task FindById_OnlyReturnsSavesOfTheAskedType(SaveType asked, bool found)
        {
            var save = NewSave(Guid.NewGuid());
            _repository.Setup(r => r.GetWithCard(save.Id)).ReturnsAsync(save);

            var result = await CreateService().FindById(save.Id, asked, true);

            Assert.Equal(found, result != null);
            _repository.Verify(r => r.GetByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task Update_OverLimitUsers_CanStillUpdateTheirSaves()
        {
            var userId = Guid.NewGuid();
            var stored = NewSave(userId);
            var incoming = NewSave(userId, stored.Id);
            SetSaveCount(SaveRules.MaxSavesPerUser + 100);
            _repository.Setup(r => r.GetWithCard(stored.Id)).ReturnsAsync(stored);
            var steps = new List<string>();
            _resolver.Setup(r => r.ResolveSlots(userId, It.IsAny<IEnumerable<SavedImage>>(), ImageIds)).Callback(() => steps.Add("resolve")).Returns(Task.CompletedTask);
            _repository.Setup(r => r.ReplaceCard(stored, incoming)).Callback(() => steps.Add("replace"));

            var result = await CreateService().Update(incoming, ImageIds, null);

            Assert.Same(stored, result);
            Assert.Equal(["resolve", "replace"], steps);
            _repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task Update_ReturnsNull_WhenTheSaveBelongsToSomeoneElse()
        {
            var stored = NewSave(Guid.NewGuid());
            _repository.Setup(r => r.GetWithCard(stored.Id)).ReturnsAsync(stored);

            var result = await CreateService().Update(NewSave(Guid.NewGuid(), stored.Id), ImageIds, null);

            Assert.Null(result);
            _repository.Verify(r => r.ReplaceCard(It.IsAny<Save>(), It.IsAny<Save>()), Times.Never);
        }

        [Theory]
        [InlineData(0, false)]
        [InlineData(0.5, false)]
        [InlineData(5, true)]
        [InlineData(-5, true)]
        public async Task Update_ThrowsConflict_WhenTheExpectedSaveTimeIsStale(double offsetMs, bool conflict)
        {
            var userId = Guid.NewGuid();
            var stored = NewSave(userId);
            stored.SaveTime = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            _repository.Setup(r => r.GetWithCard(stored.Id)).ReturnsAsync(stored);

            var update = () => CreateService().Update(NewSave(userId, stored.Id), ImageIds, stored.SaveTime.AddMilliseconds(offsetMs));

            if (conflict) await Assert.ThrowsAsync<ConflictException>(update);
            else Assert.NotNull(await update());
            _repository.Verify(r => r.SaveChangeAsync(), conflict ? Times.Never() : Times.Once());
        }

        [Fact]
        public async Task Find_FiltersByOwnerTypeAndName_NewestFirst()
        {
            RepositoryGetParams<Save>? captured = null;
            _repository.Setup(r => r.FindAsync(It.IsAny<RepositoryGetParams<Save>>()))
                .Callback((RepositoryGetParams<Save> p) => captured = p)
                .ReturnsAsync([]);
            var userId = Guid.NewGuid();

            await CreateService().Find(new SearchSaveParams { UserId = userId, Type = SaveType.Ego, Name = "Hook", Page = 2, Limit = 5 });

            var filter = captured!.Filter!.Compile();
            var match = new Save { UserId = userId, Type = SaveType.Ego, Name = "Big Hook", SaveTime = DateTime.UtcNow };
            Assert.True(filter(match));
            Assert.False(filter(new Save { UserId = userId, Type = SaveType.Identity, Name = "Hook" }));
            Assert.False(filter(new Save { UserId = Guid.NewGuid(), Type = SaveType.Ego, Name = "Hook" }));
            Assert.False(filter(new Save { UserId = userId, Type = SaveType.Ego, Name = "Other" }));
            Assert.Equal((10, 5), (captured.Skip, captured.Take));
            var older = new Save { SaveTime = match.SaveTime.AddDays(-1) };
            Assert.Equal([match, older], captured.OrderBy!(new[] { older, match }.AsQueryable()));
        }

        [Fact]
        public async Task Rename_ChangesOnlyTheTrimmedName()
        {
            var save = NewSave(Guid.NewGuid());
            _repository.Setup(r => r.GetByIdAsync(save.Id)).ReturnsAsync(save);

            var renamed = await CreateService().Rename(save.Id, SaveType.Identity, "  New name ");

            Assert.Equal("New name", renamed!.Name);
            _repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task Delete_ReturnsNull_WhenTheSaveIsMissing()
        {
            var result = await CreateService().Delete(Guid.NewGuid(), SaveType.Identity);

            Assert.Null(result);
            _repository.Verify(r => r.RemoveAsync(It.IsAny<Save>()), Times.Never);
        }

        [Fact]
        public async Task Share_GivesTheSaveACode_AndKeepsItUnlessANewOneIsAsked()
        {
            var save = NewSave(Guid.NewGuid());
            _repository.Setup(r => r.GetByIdAsync(save.Id)).ReturnsAsync(save);

            await CreateService().Share(save.Id, SaveType.Identity, false);
            var first = save.ShareCode;
            await CreateService().Share(save.Id, SaveType.Identity, false);
            Assert.Equal(first, save.ShareCode);
            Assert.Matches("^[a-z0-9]{10}$", first!);

            await CreateService().Share(save.Id, SaveType.Identity, true);
            Assert.NotEqual(first, save.ShareCode);
            _repository.Verify(r => r.SaveChangeAsync(), Times.Exactly(3));
        }

        [Fact]
        public async Task Unshare_TurnsTheLinkOff()
        {
            var save = NewSave(Guid.NewGuid());
            save.ShareCode = "k3x9p2wq0z";
            _repository.Setup(r => r.GetByIdAsync(save.Id)).ReturnsAsync(save);

            await CreateService().Unshare(save.Id, SaveType.Identity);

            Assert.Null(save.ShareCode);
        }

        [Fact]
        public async Task Share_ReturnsNull_WhenTheSaveIsOfAnotherType()
        {
            var save = NewSave(Guid.NewGuid());
            _repository.Setup(r => r.GetByIdAsync(save.Id)).ReturnsAsync(save);

            Assert.Null(await CreateService().Share(save.Id, SaveType.Ego, false));
            Assert.Null(save.ShareCode);
        }
    }
}
