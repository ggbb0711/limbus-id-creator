using Microsoft.EntityFrameworkCore;
using Server.Features.Images.Enum;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.Images.Repository
{
    public class ImageObjRepository(ServerDbContext ctx) : Repository<ImageObj>(ctx), IImageObjRepository
    {
        public Task<List<ImageObj>> GetAllImagesByStatus(ImageStatus status, int take = 10) =>
            _ctx.ImageObjs.Where(i => i.Status == status).OrderBy(i => i.Id).Take(take).ToListAsync();

        public Task<List<ImageObj>> FindUnreferenced(DateTime issuedBefore, int take) =>
            Unreferenced()
                .Where(i => i.Status != ImageStatus.Issued || i.CreatedAt < issuedBefore)
                .OrderBy(i => i.CreatedAt)
                .Take(take)
                .ToListAsync();

        public async Task<bool> IsReferenced(Guid imageId) =>
            !await Unreferenced().AnyAsync(i => i.Id == imageId);

        public Task<ImageObj?> FindBySourceUrl(string sourceUrl) =>
            _ctx.ImageObjs.FirstOrDefaultAsync(i => i.SourceUrl == sourceUrl && i.StorageKey == null);

        public Task<List<ImageObj>> FindReusable(Guid ownerId, string sha256, long maxSize, DateTime issuedAfter) =>
            _ctx.ImageObjs
                .Where(i => i.OwnerId == ownerId && i.Sha256 == sha256 && i.Size <= maxSize
                    && (i.Status == ImageStatus.Stored || (i.Status == ImageStatus.Issued && i.CreatedAt > issuedAfter)))
                .OrderByDescending(i => i.CreatedAt)
                .Take(3)
                .ToListAsync();

        public Task<int> CountIssued(Guid ownerId, DateTime issuedAfter) =>
            _ctx.ImageObjs.CountAsync(i => i.OwnerId == ownerId && i.Status == ImageStatus.Issued && i.CreatedAt > issuedAfter);

        public async Task SaveOrDetach(ImageObj image)
        {
            try
            {
                await _ctx.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                _ctx.Entry(image).State = EntityState.Detached;
                throw;
            }
        }

        public Task<bool> DeleteIfUnreferenced(ImageObj image, Func<Task> beforeCommit) =>
            _ctx.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var transaction = await _ctx.Database.BeginTransactionAsync();
                try
                {
                    _ctx.ImageObjs.Remove(image);
                    await _ctx.SaveChangesAsync();
                    await beforeCommit();
                    await transaction.CommitAsync();
                    return true;
                }
                catch (DbUpdateException)
                {
                    await transaction.RollbackAsync();
                    _ctx.Entry(image).State = EntityState.Detached;
                    return false;
                }
            });

        private IQueryable<ImageObj> Unreferenced() =>
            _ctx.ImageObjs.Where(i =>
                !_ctx.SavedIDInfos.Any(s => s.ImageAttachId == i.Id)
                && !_ctx.SavedEGOInfos.Any(s => s.ImageAttachId == i.Id)
                && !_ctx.SavedId.Any(s => s.SplashArtId == i.Id || s.SinnerIconId == i.Id)
                && !_ctx.SavedEgo.Any(s => s.SplashArtId == i.Id || s.SinnerIconId == i.Id)
                && !_ctx.OffenseSkill.Any(s => s.ImageAttachId == i.Id)
                && !_ctx.DefenseSkill.Any(s => s.ImageAttachId == i.Id)
                && !_ctx.CustomEffect.Any(s => s.ImageAttachId == i.Id)
                && !_ctx.Users.Any(u => u.UserIconId == i.Id)
                && !_ctx.PostCard.Any(c => c.PreviewId == i.Id)
                && !_ctx.PostImages.Any(p => p.ImageObjId == i.Id)
                && !_ctx.PostCardImages.Any(p => p.ImageObjId == i.Id));
    }
}
