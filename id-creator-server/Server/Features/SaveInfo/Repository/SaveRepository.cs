using Microsoft.EntityFrameworkCore;
using Server.Features.SaveInfo.Data;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.SaveInfo.Repository
{
    public class SaveRepository(ServerDbContext ctx) : Repository<Save>(ctx), ISaveRepository
    {
        public Task<Save?> GetWithCard(Guid id) => WithCard.FirstOrDefaultAsync(s => s.Id == id);

        public Task<Save?> GetShared(string code) =>
            WithCard.Include(s => s.User).ThenInclude(u => u!.UserIcon).FirstOrDefaultAsync(s => s.ShareCode == code);

        private IQueryable<Save> WithCard =>
            Set
                .Include(s => s.Card).ThenInclude(c => c!.SplashArt)
                .Include(s => s.Card).ThenInclude(c => c!.SinnerIcon)
                .Include(s => s.Card).ThenInclude(c => c!.Skills).ThenInclude(skill => skill.Image)
                .Include(s => s.Card).ThenInclude(c => c!.Pages).ThenInclude(p => p.Preview)
                .Include(s => s.Card).ThenInclude(c => c!.Pages).ThenInclude(p => p.Skills)
                .AsSplitQuery();

        public void ReplaceCard(Save tracked, Save incoming)
        {
            var card = tracked.Card!;
            var next = incoming.Card!;
            tracked.Name = incoming.Name;
            card.Title = next.Title;
            card.Name = next.Name;
            card.SinnerColor = next.SinnerColor;
            card.SplashArt = next.SplashArt;
            card.SplashArtId = next.SplashArtId;
            card.SinnerIcon = next.SinnerIcon;
            card.SinnerIconId = next.SinnerIconId;
            if (SaveJson.Normalize(card.Stats, SaveJson.StatsTypeOf(tracked.Type)) != next.Stats) card.Stats = next.Stats;
            SyncSkills(card, next.Skills);
            SyncPages(card, next.Pages);
        }

        private void SyncSkills(SaveCard card, ICollection<Skill> incoming)
        {
            foreach (var skill in incoming)
            {
                var existing = card.Skills.FirstOrDefault(s => s.Id == skill.Id);
                if (existing == null)
                {
                    card.Skills.Add(skill);
                    _ctx.Add(skill);
                    continue;
                }
                existing.Type = skill.Type;
                existing.Name = skill.Name;
                existing.Image = skill.Image;
                existing.ImageId = skill.ImageId;
                if (SaveJson.Normalize(existing.Data, SaveJson.DataTypeOf(existing.Type)) != skill.Data) existing.Data = skill.Data;
            }
            foreach (var removed in card.Skills.Where(s => incoming.All(skill => skill.Id != s.Id)).ToList())
            {
                card.Skills.Remove(removed);
                _ctx.Remove(removed);
            }
        }

        private void SyncPages(SaveCard card, ICollection<SavePage> incoming)
        {
            foreach (var page in incoming)
            {
                var existing = card.Pages.FirstOrDefault(p => p.Id == page.Id);
                if (existing == null)
                {
                    card.Pages.Add(page);
                    _ctx.Add(page);
                    continue;
                }
                existing.Name = page.Name;
                existing.Position = page.Position;
                existing.Preview = page.Preview;
                existing.PreviewId = page.PreviewId;
                existing.Layout = page.Layout;
                existing.Width = page.Width;
                existing.Height = page.Height;
                existing.SplashArtMode = page.SplashArtMode;
                existing.SplashArtScale = page.SplashArtScale;
                existing.SplashArtX = page.SplashArtX;
                existing.SplashArtY = page.SplashArtY;
                existing.HideStats = page.HideStats;
                existing.HideSinCost = page.HideSinCost;
                existing.HideSinResistance = page.HideSinResistance;
                existing.IsPreview = page.IsPreview;
                SyncPageSkills(existing, page.Skills);
            }
            foreach (var removed in card.Pages.Where(p => incoming.All(page => page.Id != p.Id)).ToList())
            {
                card.Pages.Remove(removed);
                _ctx.Remove(removed);
            }
        }

        private void SyncPageSkills(SavePage page, ICollection<PageSkill> incoming)
        {
            foreach (var skill in incoming)
            {
                var existing = page.Skills.FirstOrDefault(s => s.SkillId == skill.SkillId);
                if (existing == null)
                {
                    var added = new PageSkill
                    {
                        SaveId = page.SaveId,
                        PageId = page.Id,
                        SkillId = skill.SkillId,
                        Position = skill.Position,
                        IsHidden = skill.IsHidden,
                        IsShortened = skill.IsShortened,
                    };
                    page.Skills.Add(added);
                    _ctx.Add(added);
                    continue;
                }
                existing.Position = skill.Position;
                existing.IsHidden = skill.IsHidden;
                existing.IsShortened = skill.IsShortened;
            }
            foreach (var removed in page.Skills.Where(s => incoming.All(skill => skill.SkillId != s.SkillId)).ToList())
            {
                page.Skills.Remove(removed);
                _ctx.Remove(removed);
            }
        }
    }
}
