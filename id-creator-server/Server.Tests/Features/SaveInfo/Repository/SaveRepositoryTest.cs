using Microsoft.EntityFrameworkCore;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Repository;
using Server.Shared.Database;
using Server.Shared.Model;

namespace Server.Tests.Features.SaveInfo.Repository
{
    public class SaveRepositoryTest
    {
        private static async Task<(ServerDbContext Db, Save Stored)> Seed(Guid saveId)
        {
            var db = MockDatabase.CreateDbConnection();
            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(saveId)), Guid.NewGuid());
            db.Saves.Add(save);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            return (db, save);
        }

        private static Save Incoming(Guid saveId, List<SkillRequestBase> skills, List<PageRequestDTO> pages)
        {
            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(saveId, skills, pages));
            var card = save.Card!;
            card.SplashArt = card.SinnerIcon = null;
            foreach (var skill in card.Skills) skill.Image = null;
            foreach (var page in card.Pages) page.Preview = null;
            return save;
        }

        [Fact]
        public async Task GetShared_LoadsTheSaveWithItsCardAndAuthor_ByShareCode()
        {
            var db = MockDatabase.CreateDbConnection();
            var userId = Guid.NewGuid();
            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(Guid.NewGuid())), userId);
            save.ShareCode = "k3x9p2wq0z";
            save.User = new Server.Shared.Model.User { Id = userId, UserName = "Author", UserIcon = new ImageObj { SourceUrl = "icon" } };
            db.Saves.Add(save);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            var repository = new SaveRepository(db);

            var loaded = await repository.GetShared("k3x9p2wq0z");

            Assert.Equal(save.Id, loaded!.Id);
            Assert.Equal("icon", loaded.User!.UserIcon.Url);
            Assert.NotNull(Assert.Single(loaded.Card!.Pages).Preview);
            Assert.Null(await repository.GetShared("missing000"));
        }

        [Fact]
        public async Task GetWithCard_LoadsTheCardWithItsSkillsPagesAndImages()
        {
            var (db, stored) = await Seed(Guid.NewGuid());

            var loaded = await new SaveRepository(db).GetWithCard(stored.Id);

            Assert.NotNull(loaded!.Card);
            Assert.Equal(5, loaded.Card!.Skills.Count);
            Assert.NotNull(loaded.Card.SplashArt);
            Assert.NotNull(loaded.Card.Skills.Single(s => s.Type == SkillType.OffenseSkill).Image);
            var page = Assert.Single(loaded.Card.Pages);
            Assert.NotNull(page.Preview);
            Assert.Equal(5, page.Skills.Count);
        }

        [Fact]
        public async Task ReplaceCard_AddsUpdatesAndRemovesSkills_AndKeepsThePageId()
        {
            var saveId = Guid.NewGuid();
            var (db, stored) = await Seed(saveId);
            var repo = new SaveRepository(db);
            var tracked = (await repo.GetWithCard(saveId))!;
            var pageId = tracked.Card!.Pages.Single().Id;
            var originalSkills = SaveTestData.IdMapper.ToResponse(stored).SaveInfo!.SkillDetails;
            var changed = (RequestOffenseSkill)originalSkills[0];
            changed.Name = "Renamed";
            changed.SkillEffect = "<p>new text</p>";
            var added = new RequestMentalEffect { InputId = Guid.NewGuid(), Type = SkillType.MentalEffect, Effect = "new" };
            List<SkillRequestBase> next = [added, changed, originalSkills[2]];

            repo.ReplaceCard(tracked, Incoming(saveId, next, [SaveTestData.CoverPage(next, pageId)]));
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var reloaded = (await repo.GetWithCard(saveId))!;
            Assert.Equal(next.Select(s => s.InputId).Order(), reloaded.Card!.Skills.Select(s => s.Id).Order());
            var renamed = reloaded.Card.Skills.Single(s => s.Id == changed.InputId);
            Assert.Equal("Renamed", renamed.Name);
            Assert.Contains("new text", renamed.Data);
            var page = Assert.Single(reloaded.Card.Pages);
            Assert.Equal(pageId, page.Id);
            Assert.Equal(next.Select(s => s.InputId), page.Skills.OrderBy(s => s.Position).Select(s => s.SkillId));
            Assert.Equal(3, await db.PageSkills.CountAsync());
        }

        [Fact]
        public async Task ReplaceCard_DoesNotRewriteSkillData_WhenOnlyItsJsonKeyOrderDiffers()
        {
            var saveId = Guid.NewGuid();
            var (db, stored) = await Seed(saveId);
            var mental = stored.Card!.Skills.Single(s => s.Type == SkillType.MentalEffect);
            var reordered = await db.Skills.SingleAsync(s => s.Id == mental.Id);
            reordered.Data = "{ \"effect\" : \"calm\" }";
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
            var repo = new SaveRepository(db);
            var tracked = (await repo.GetWithCard(saveId))!;

            var skills = SaveTestData.IdMapper.ToResponse(stored).SaveInfo!.SkillDetails;
            repo.ReplaceCard(tracked, Incoming(saveId, skills, [SaveTestData.CoverPage(skills, tracked.Card!.Pages.Single().Id)]));
            db.ChangeTracker.DetectChanges();

            var entry = db.Entry(tracked.Card!.Skills.Single(s => s.Id == mental.Id));
            Assert.False(entry.Property(s => s.Data).IsModified);
        }

        [Fact]
        public async Task Remove_DeletesTheCardSkillsAndPages()
        {
            var saveId = Guid.NewGuid();
            var (db, _) = await Seed(saveId);
            var repo = new SaveRepository(db);

            await repo.RemoveAsync((await repo.GetWithCard(saveId))!);
            await db.SaveChangesAsync();

            Assert.Equal((0, 0, 0, 0), (await db.SaveCards.CountAsync(), await db.Skills.CountAsync(), await db.SavePages.CountAsync(), await db.PageSkills.CountAsync()));
        }

        [Fact]
        public async Task ReplaceCard_MatchesPagesById_SoTheyCanBeReorderedAddedAndRemoved()
        {
            var saveId = Guid.NewGuid();
            var (db, stored) = await Seed(saveId);
            var repo = new SaveRepository(db);
            var tracked = (await repo.GetWithCard(saveId))!;
            var keptId = tracked.Card!.Pages.Single().Id;
            var skills = SaveTestData.IdMapper.ToResponse(stored).SaveInfo!.SkillDetails;
            var added = SaveTestData.CoverPage(skills);
            added.Name = "New";
            var kept = SaveTestData.CoverPage(skills, keptId);
            kept.Name = "Renamed";
            kept.IsPreview = true;
            kept.Skills[0].Hidden = true;

            repo.ReplaceCard(tracked, Incoming(saveId, skills, [added, kept]));
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var pages = (await repo.GetWithCard(saveId))!.Card!.Pages.OrderBy(p => p.Position).ToList();
            Assert.Equal([(added.Id, "New", 0, false), (keptId, "Renamed", 1, true)], pages.Select(p => (p.Id, p.Name, p.Position, p.IsPreview)));
            Assert.True(pages[1].Skills.Single(s => s.Position == 0).IsHidden);
            Assert.Equal(10, await db.PageSkills.CountAsync());

            tracked = (await repo.GetWithCard(saveId))!;
            repo.ReplaceCard(tracked, Incoming(saveId, skills, [added]));
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            Assert.Equal([added.Id], (await repo.GetWithCard(saveId))!.Card!.Pages.Select(p => p.Id));
            Assert.Equal(5, await db.PageSkills.CountAsync());
        }
    }
}
