using Microsoft.EntityFrameworkCore;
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

        private static Save Incoming(Guid saveId, List<SkillRequestBase> skills)
        {
            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(saveId, skills));
            var card = save.Card!;
            card.SplashArt = card.SinnerIcon = null;
            foreach (var skill in card.Skills) skill.Image = null;
            foreach (var page in card.Pages) page.Preview = null;
            return save;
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

            repo.ReplaceCard(tracked, Incoming(saveId, next));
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

            repo.ReplaceCard(tracked, Incoming(saveId, SaveTestData.IdMapper.ToResponse(stored).SaveInfo!.SkillDetails));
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
    }
}
