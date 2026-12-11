using AutoFixture;
using Moq;
using Server.Features.Images.Enum;
using Server.Features.Images.Service;
using Server.Features.SaveInfo.Repository;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Tests.Features.SaveInfo.Service
{
    public class SaveInfoServiceTest
    {
        private static readonly IReadOnlyDictionary<string, Guid> ImageIds = new Dictionary<string, Guid> { ["https://img/a.webp"] = Guid.NewGuid() };

        [Fact]
        public async Task ShouldCreateSaveInfo_AfterResolvingEveryImageSlotWithItsPurpose()
        {
            var fixture = new Fixture();
            var entry = MockSaveData.CreateSavedIdEntry(
                fixture, Guid.NewGuid(), "Effect",
                offenseSkills: MockSaveData.CreateOffenseSkills(fixture, 0),
                customEffects: MockSaveData.CreateCustomEffects(fixture, 1));
            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            saveInfoRepository.Setup(r => r.AddAsync(entry)).ReturnsAsync(entry);
            var resolveService = new Mock<IImageResolveService>();
            List<ImagePurpose> purposes = [];
            resolveService.Setup(r => r.ResolveSlots(entry.UserId, It.IsAny<IEnumerable<SavedImage>>(), ImageIds))
                .Callback((Guid _, IEnumerable<SavedImage> slots, IReadOnlyDictionary<string, Guid> _) => purposes = [.. slots.Select(slot => slot.Purpose)])
                .Returns(Task.CompletedTask);
            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, new Mock<ISavedSkillRepository>().Object, resolveService.Object);

            var result = await service.CreateSavedInfo(entry, ImageIds);

            Assert.Same(entry, result);
            Assert.Equal([ImagePurpose.Thumbnail, ImagePurpose.SplashArt, ImagePurpose.SinnerIcon, ImagePurpose.SkillImage, ImagePurpose.CustomEffectImage], purposes);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task ShouldNotCreateSaveInfo_WhenAnImageCannotBeResolved()
        {
            var fixture = new Fixture();
            var entry = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var resolveService = new Mock<IImageResolveService>();
            resolveService.Setup(r => r.ResolveSlots(It.IsAny<Guid>(), It.IsAny<IEnumerable<SavedImage>>(), It.IsAny<IReadOnlyDictionary<string, Guid>>()))
                .ThrowsAsync(new BadRequestException(ApiErrors.ImageNotUploaded));
            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, new Mock<ISavedSkillRepository>().Object, resolveService.Object);

            await Assert.ThrowsAsync<BadRequestException>(() => service.CreateSavedInfo(entry, ImageIds));

            saveInfoRepository.Verify(r => r.AddAsync(It.IsAny<SavedIDInfo>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldUpdateSavedInfo_ResolvingTheNewImagesBeforeMerging()
        {
            var fixture = new Fixture();
            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            newSave.Id = oldSave.Id;
            newSave.UserId = oldSave.UserId;
            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);
            var steps = new List<string>();
            var resolveService = new Mock<IImageResolveService>();
            resolveService.Setup(r => r.ResolveSlots(newSave.UserId, It.IsAny<IEnumerable<SavedImage>>(), ImageIds))
                .Callback(() => steps.Add("resolve")).Returns(Task.CompletedTask);
            saveInfoRepository.Setup(r => r.MergeSavedInfo(oldSave, newSave))
                .Callback(() => steps.Add("merge")).Returns(Task.CompletedTask);
            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, new Mock<ISavedSkillRepository>().Object, resolveService.Object);

            await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Equal(["resolve", "merge"], steps);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task ShouldNotUpdateSavedInfo_WhenAnImageCannotBeResolved()
        {
            var fixture = new Fixture();
            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            newSave.Id = oldSave.Id;
            newSave.UserId = oldSave.UserId;
            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);
            var resolveService = new Mock<IImageResolveService>();
            resolveService.Setup(r => r.ResolveSlots(It.IsAny<Guid>(), It.IsAny<IEnumerable<SavedImage>>(), It.IsAny<IReadOnlyDictionary<string, Guid>>()))
                .ThrowsAsync(new BadRequestException(ApiErrors.ImageNotUploaded));
            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, new Mock<ISavedSkillRepository>().Object, resolveService.Object);

            await Assert.ThrowsAsync<BadRequestException>(() => service.UpdateSavedInfo(newSave, ImageIds, null));

            saveInfoRepository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldDeleteSavedInfo_WhenFound()
        {
            var fixture = new Fixture();
            var entry = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(entry.Id)).ReturnsAsync(entry);
            saveInfoRepository.Setup(r => r.RemoveAsync(entry)).Returns(Task.CompletedTask);
            saveInfoRepository.Setup(r => r.SaveChangeAsync()).Returns(Task.CompletedTask);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.DeleteSavedInfo(entry.Id);

            Assert.Same(entry, result);
            saveInfoRepository.Verify(r => r.RemoveAsync(entry), Times.Once);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task ShouldNotDeleteSavedInfo_WhenNotFound()
        {
            var id = Guid.NewGuid();

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(id)).ReturnsAsync((SavedIDInfo?)null);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.DeleteSavedInfo(id);

            Assert.Null(result);
            saveInfoRepository.Verify(r => r.RemoveAsync(It.IsAny<SavedIDInfo>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldFindSavedInfoById_WithoutIncludeSkill_CallsGetByIdAsync()
        {
            var fixture = new Fixture();
            var entry = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsync(entry.Id)).ReturnsAsync(entry);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfoById(entry.Id);

            Assert.Same(entry, result);
            saveInfoRepository.Verify(r => r.GetByIdAsync(entry.Id), Times.Once);
            saveInfoRepository.Verify(r => r.GetByIdAsyncIncludingSaved(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task ShouldFindSavedInfoById_WithIncludeSkill_CallsGetByIdAsyncIncludingSaved()
        {
            var fixture = new Fixture();
            var entry = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(entry.Id)).ReturnsAsync(entry);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfoById(entry.Id, includeSkill: true);

            Assert.Same(entry, result);
            saveInfoRepository.Verify(r => r.GetByIdAsyncIncludingSaved(entry.Id), Times.Once);
            saveInfoRepository.Verify(r => r.GetByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task ShouldFindSavedInfos_ComputesSkipAndTakeAndReturnsCorrectPage()
        {
            var fixture = new Fixture();
            var userId = Guid.NewGuid();

            var entries = Enumerable.Range(0, 6)
                .Select(i =>
                {
                    var entry = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
                    entry.UserId = userId;
                    entry.SaveTime = new DateTime(2024, 1, 1).AddDays(i);
                    return entry;
                })
                .ToList();

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();
            SetupFindAsync(saveInfoRepository, entries);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfos(new SearchSaveParams { UserId = userId, Page = 1, Limit = 2 });

            Assert.Equal(2, result.Count);
            Assert.Equal(entries[3].Id, result[0].Id);
            Assert.Equal(entries[2].Id, result[1].Id);
        }

        [Fact]
        public async Task ShouldFindSavedInfos_FiltersByNameAndUserIdAndOrdersBySaveTimeDescending()
        {
            var fixture = new Fixture();
            var userId = Guid.NewGuid();

            var matchingOld = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            matchingOld.UserId = userId;
            matchingOld.Name = "Ishmael Build";
            matchingOld.SaveTime = new DateTime(2020, 1, 1);

            var matchingNew = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            matchingNew.UserId = userId;
            matchingNew.Name = "Ishmael Reforged";
            matchingNew.SaveTime = new DateTime(2022, 1, 1);

            var wrongName = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            wrongName.UserId = userId;
            wrongName.Name = "Something Else";
            wrongName.SaveTime = new DateTime(2021, 1, 1);

            var wrongUser = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            wrongUser.UserId = Guid.NewGuid();
            wrongUser.Name = "Ishmael Build";
            wrongUser.SaveTime = new DateTime(2023, 1, 1);

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();
            SetupFindAsync(saveInfoRepository, [matchingOld, matchingNew, wrongName, wrongUser]);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfos(new SearchSaveParams { Name = "Ish", UserId = userId });

            Assert.Equal([matchingNew.Id, matchingOld.Id], result.Select(r => r.Id));
        }

        [Fact]
        public async Task ShouldFindSavedInfos_WithDefaultOptions_ReturnsAllSavesForUserOnFirstPage()
        {
            var fixture = new Fixture();
            var userId = Guid.NewGuid();

            var save1 = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            save1.UserId = userId;
            save1.Name = "Alpha Build";
            var save2 = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            save2.UserId = userId;
            save2.Name = "Beta Build";
            var save3 = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            save3.UserId = userId;
            save3.Name = "Gamma Build";

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();
            SetupFindAsync(saveInfoRepository, [save1, save2, save3]);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfos(new SearchSaveParams { UserId = userId });

            Assert.Equal(3, result.Count);
            Assert.Contains(result, s => s.Id == save1.Id);
            Assert.Contains(result, s => s.Id == save2.Id);
            Assert.Contains(result, s => s.Id == save3.Id);
        }

        [Fact]
        public async Task ShouldFindSavedInfos_WithUserId_OnlyReturnsSavesForThatUser()
        {
            var fixture = new Fixture();
            var targetUserId = Guid.NewGuid();
            var otherUserId = Guid.NewGuid();

            var ownSave1 = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            ownSave1.UserId = targetUserId;
            var ownSave2 = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            ownSave2.UserId = targetUserId;
            var otherUserSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            otherUserSave.UserId = otherUserId;

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();
            SetupFindAsync(saveInfoRepository, [ownSave1, ownSave2, otherUserSave]);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.FindSavedInfos(new SearchSaveParams { UserId = targetUserId });

            Assert.Equal(2, result.Count);
            Assert.All(result, s => Assert.Equal(targetUserId, s.UserId));
            Assert.DoesNotContain(result, s => s.Id == otherUserSave.Id);
        }

        private static void SetupFindAsync(
            Mock<ISaveInfoRepository<SavedIDInfo, SavedId>> repository,
            List<SavedIDInfo> allEntries)
        {
            repository
                .Setup(r => r.FindAsync(It.IsAny<RepositoryGetParams<SavedIDInfo>>()))
                .Returns((RepositoryGetParams<SavedIDInfo> p) =>
                {
                    IQueryable<SavedIDInfo> query = allEntries.AsQueryable();
                    if (p.Filter != null) query = query.Where(p.Filter);
                    if (p.OrderBy != null) query = p.OrderBy(query);
                    return Task.FromResult(query.Skip(p.Skip).Take(p.Take).AsEnumerable());
                });
        }

        [Fact]
        public async Task ShouldReturnNull_WhenOldSaveNotFound()
        {
            var fixture = new Fixture();
            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync((SavedIDInfo?)null);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Null(result);
            saveInfoRepository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            savedSkillRepository.Verify(r => r.UpdateSavedSkill(It.IsAny<SavedSkill>(), It.IsAny<SavedSkill>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldReturnNull_WhenOldSavedIsNull()
        {
            var fixture = new Fixture();
            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            oldSave.Saved = null!;

            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            newSave.Id = oldSave.Id;
            newSave.UserId = oldSave.UserId;

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Null(result);
            saveInfoRepository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            savedSkillRepository.Verify(r => r.UpdateSavedSkill(It.IsAny<SavedSkill>(), It.IsAny<SavedSkill>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldReturnNull_WhenOwnershipMismatch()
        {
            var fixture = new Fixture();
            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");

            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            newSave.Id = oldSave.Id;

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Null(result);
            saveInfoRepository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            savedSkillRepository.Verify(r => r.UpdateSavedSkill(It.IsAny<SavedSkill>(), It.IsAny<SavedSkill>()), Times.Never);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task ShouldUpdateSavedInfo_MergingTheSaveAndItsSkills()
        {
            var fixture = new Fixture();
            var matchedSkillId = Guid.NewGuid();

            var oldOffenseSkills = MockSaveData.CreateOffenseSkills(fixture, 0);
            oldOffenseSkills[0].Id = matchedSkillId;

            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect", offenseSkills: oldOffenseSkills);

            var matchedNewSkill = MockSaveData.CreateOffenseSkills(fixture, 0)[0];
            matchedNewSkill.Id = matchedSkillId;
            var unmatchedNewSkill = MockSaveData.CreateOffenseSkills(fixture, 1)[0];

            var newSave = MockSaveData.CreateSavedIdEntry(
                fixture, Guid.NewGuid(), "Effect",
                offenseSkills: [matchedNewSkill, unmatchedNewSkill]);
            newSave.Id = oldSave.Id;
            newSave.UserId = oldSave.UserId;

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            var savedSkillRepository = new Mock<ISavedSkillRepository>();

            saveInfoRepository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);
            saveInfoRepository.Setup(r => r.MergeSavedInfo(oldSave, newSave)).Returns(Task.CompletedTask);
            savedSkillRepository
                .Setup(r => r.UpdateSavedSkill(oldSave.Saved.Skill, newSave.Saved.Skill))
                .ReturnsAsync(oldSave.Saved.Skill);
            saveInfoRepository.Setup(r => r.SaveChangeAsync()).Returns(Task.CompletedTask);

            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, savedSkillRepository.Object, new Mock<IImageResolveService>().Object);

            var result = await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Same(oldSave, result);
            saveInfoRepository.Verify(r => r.MergeSavedInfo(oldSave, newSave), Times.Once);
            savedSkillRepository.Verify(r => r.UpdateSavedSkill(oldSave.Saved.Skill, newSave.Saved.Skill), Times.Once);
            saveInfoRepository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task ShouldCountSavedInfos_UsingTheSameNameAndUserFilterAsTheSearch()
        {
            var fixture = new Fixture();
            var userId = Guid.NewGuid();
            var matching = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            matching.UserId = userId;
            matching.Name = "Blade Lineage Faust";
            var wrongName = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            wrongName.UserId = userId;
            wrongName.Name = "Gregor";
            var wrongUser = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            wrongUser.Name = "Blade Lineage Faust";
            var entries = new List<SavedIDInfo> { matching, wrongName, wrongUser };

            var saveInfoRepository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            saveInfoRepository
                .Setup(r => r.CountAsync(It.IsAny<System.Linq.Expressions.Expression<Func<SavedIDInfo, bool>>>()))
                .Returns((System.Linq.Expressions.Expression<Func<SavedIDInfo, bool>> filter) =>
                    Task.FromResult(entries.AsQueryable().Count(filter)));
            var service = new SavedInfoService<SavedIDInfo, SavedId>(saveInfoRepository.Object, new Mock<ISavedSkillRepository>().Object, new Mock<IImageResolveService>().Object);

            var count = await service.CountSavedInfos(new SearchSaveParams { UserId = userId, Name = "Lineage", Page = 3, Limit = 1 });

            Assert.Equal(1, count);
        }

        private static (SavedIDInfo oldSave, SavedIDInfo newSave, Mock<ISaveInfoRepository<SavedIDInfo, SavedId>> repository, Mock<IImageResolveService> resolve, SavedInfoService<SavedIDInfo, SavedId> service) CreateUpdateScenario(DateTime storedSaveTime)
        {
            var fixture = new Fixture();
            var oldSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            oldSave.SaveTime = storedSaveTime;
            var newSave = MockSaveData.CreateSavedIdEntry(fixture, Guid.NewGuid(), "Effect");
            newSave.Id = oldSave.Id;
            newSave.UserId = oldSave.UserId;
            var repository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            repository.Setup(r => r.GetByIdAsyncIncludingSaved(newSave.Id)).ReturnsAsync(oldSave);
            var resolve = new Mock<IImageResolveService>();
            var service = new SavedInfoService<SavedIDInfo, SavedId>(repository.Object, new Mock<ISavedSkillRepository>().Object, resolve.Object);
            return (oldSave, newSave, repository, resolve, service);
        }

        private static readonly DateTime StoredSaveTime = new(2026, 1, 1, 12, 0, 0, 123, DateTimeKind.Unspecified);

        [Theory]
        [InlineData(0)]
        [InlineData(0.5)]
        [InlineData(-0.9)]
        public async Task UpdateSavedInfo_SavesWithNewServerSaveTime_WhenExpectedSaveTimeMatchesWithin1Ms(double offsetMs)
        {
            var (oldSave, newSave, repository, _, service) = CreateUpdateScenario(StoredSaveTime);
            var before = DateTime.UtcNow;

            var result = await service.UpdateSavedInfo(newSave, ImageIds, DateTime.SpecifyKind(StoredSaveTime, DateTimeKind.Utc).AddMilliseconds(offsetMs));

            Assert.Same(oldSave, result);
            Assert.InRange(oldSave.SaveTime, before, DateTime.UtcNow);
            repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Theory]
        [InlineData(2)]
        [InlineData(-2)]
        [InlineData(60000)]
        public async Task UpdateSavedInfo_ThrowsConflictAndSavesNothing_WhenExpectedSaveTimeIsStale(double offsetMs)
        {
            var (oldSave, newSave, repository, resolve, service) = CreateUpdateScenario(StoredSaveTime);

            var ex = await Assert.ThrowsAsync<ConflictException>(() =>
                service.UpdateSavedInfo(newSave, ImageIds, StoredSaveTime.AddMilliseconds(offsetMs)));

            Assert.Equal(ApiErrors.SaveConflict.Code, ex.ErrorCode);
            Assert.Equal(StoredSaveTime, oldSave.SaveTime);
            resolve.Verify(r => r.ResolveSlots(It.IsAny<Guid>(), It.IsAny<IEnumerable<SavedImage>>(), It.IsAny<IReadOnlyDictionary<string, Guid>>()), Times.Never);
            repository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            repository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }

        [Fact]
        public async Task UpdateSavedInfo_Overwrites_WhenExpectedSaveTimeIsMissing()
        {
            var (oldSave, newSave, repository, _, service) = CreateUpdateScenario(StoredSaveTime);

            var result = await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.Same(oldSave, result);
            repository.Verify(r => r.MergeSavedInfo(oldSave, newSave), Times.Once);
            repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task UpdateSavedInfo_IgnoresClientSaveTime()
        {
            var (oldSave, newSave, _, _, service) = CreateUpdateScenario(StoredSaveTime);
            newSave.SaveTime = new DateTime(1999, 1, 1);
            var before = DateTime.UtcNow;

            await service.UpdateSavedInfo(newSave, ImageIds, null);

            Assert.InRange(oldSave.SaveTime, before, DateTime.UtcNow);
        }

        [Fact]
        public async Task CreateSavedInfo_IgnoresClientSaveTime()
        {
            var entry = MockSaveData.CreateSavedIdEntry(new Fixture(), Guid.NewGuid(), "Effect");
            entry.SaveTime = new DateTime(1999, 1, 1);
            var repository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            repository.Setup(r => r.AddAsync(entry)).ReturnsAsync(entry);
            var service = new SavedInfoService<SavedIDInfo, SavedId>(repository.Object, new Mock<ISavedSkillRepository>().Object, new Mock<IImageResolveService>().Object);
            var before = DateTime.UtcNow;

            var result = await service.CreateSavedInfo(entry, ImageIds);

            Assert.InRange(result.SaveTime, before, DateTime.UtcNow);
        }

        [Fact]
        public async Task RenameSavedInfo_ChangesOnlyTheTrimmedName()
        {
            var entry = MockSaveData.CreateSavedIdEntry(new Fixture(), Guid.NewGuid(), "Effect");
            entry.SaveTime = StoredSaveTime;
            var image = entry.ImageAttach;
            var repository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            repository.Setup(r => r.GetByIdAsync(entry.Id)).ReturnsAsync(entry);
            var resolve = new Mock<IImageResolveService>();
            var service = new SavedInfoService<SavedIDInfo, SavedId>(repository.Object, new Mock<ISavedSkillRepository>().Object, resolve.Object);

            var result = await service.RenameSavedInfo(entry.Id, "  New name  ");

            Assert.Same(entry, result);
            Assert.Equal("New name", entry.Name);
            Assert.Equal(StoredSaveTime, entry.SaveTime);
            Assert.Same(image, entry.ImageAttach);
            resolve.VerifyNoOtherCalls();
            repository.Verify(r => r.MergeSavedInfo(It.IsAny<SavedIDInfo>(), It.IsAny<SavedIDInfo>()), Times.Never);
            repository.Verify(r => r.SaveChangeAsync(), Times.Once);
        }

        [Fact]
        public async Task RenameSavedInfo_ReturnsNull_WhenSaveDoesNotExist()
        {
            var repository = new Mock<ISaveInfoRepository<SavedIDInfo, SavedId>>();
            repository.Setup(r => r.GetByIdAsync(It.IsAny<Guid>())).ReturnsAsync((SavedIDInfo?)null);
            var service = new SavedInfoService<SavedIDInfo, SavedId>(repository.Object, new Mock<ISavedSkillRepository>().Object, new Mock<IImageResolveService>().Object);

            Assert.Null(await service.RenameSavedInfo(Guid.NewGuid(), "Name"));
            repository.Verify(r => r.SaveChangeAsync(), Times.Never);
        }
    }
}
