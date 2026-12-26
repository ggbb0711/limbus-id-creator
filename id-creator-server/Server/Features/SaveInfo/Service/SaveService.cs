using Server.Features.Post;
using System.Linq.Expressions;
using Server.Features.Images.Service;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Repository;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Features.SaveInfo.Service
{
    public class SaveService(ISaveRepository saveRepository, IImageResolveService imageResolveService, TimeProvider clock) : ISaveService
    {
        private static readonly TimeSpan SaveTimeTolerance = TimeSpan.FromMilliseconds(1);

        public async Task<Save> Create(Save save, IReadOnlyDictionary<string, Guid> imageIds)
        {
            if (await saveRepository.CountAsync(s => s.UserId == save.UserId) >= SaveRules.MaxSavesPerUser)
                throw new ConflictException(ApiErrors.SaveLimitReached);

            await imageResolveService.ResolveSlots(save.UserId, save.Card!.ImagesOf(), imageIds);
            save.SaveTime = clock.GetUtcNow().UtcDateTime;
            var created = await saveRepository.AddAsync(save);
            await saveRepository.SaveChangeAsync();
            return created;
        }

        public async Task<Save?> FindById(Guid id, SaveType type, bool includeCard = false)
        {
            var save = includeCard ? await saveRepository.GetWithCard(id) : await saveRepository.GetByIdAsync(id);
            return save?.Type == type ? save : null;
        }

        private static Expression<Func<Save, bool>> Matches(SearchSaveParams option) =>
            s => s.UserId == option.UserId && s.Type == option.Type && s.Name.Contains(option.Name);

        public Task<int> Count(SearchSaveParams option) => saveRepository.CountAsync(Matches(option));

        public async Task<List<Save>> Find(SearchSaveParams option) =>
            [.. await saveRepository.FindAsync(new RepositoryGetParams<Save>()
            {
                Filter = Matches(option),
                IncludeProperties = "Card.Pages.Preview",
                OrderBy = q => q.OrderByDescending(s => s.SaveTime),
                Skip = option.Page * option.Limit,
                Take = option.Limit,
            })];

        public async Task<Save?> Update(Save incoming, IReadOnlyDictionary<string, Guid> imageIds, DateTime? expectedSaveTime)
        {
            var save = await FindById(incoming.Id, incoming.Type, true);
            if (save?.Card == null || save.UserId != incoming.UserId) return null;
            if (expectedSaveTime is DateTime expected && (AsUtc(save.SaveTime) - AsUtc(expected)).Duration() > SaveTimeTolerance)
                throw new ConflictException(ApiErrors.SaveConflict);

            await imageResolveService.ResolveSlots(incoming.UserId, incoming.Card!.ImagesOf(), imageIds);
            saveRepository.ReplaceCard(save, incoming);
            save.SaveTime = clock.GetUtcNow().UtcDateTime;
            await saveRepository.SaveChangeAsync();
            return save;
        }

        public async Task<Save?> Share(Guid id, SaveType type, bool newCode)
        {
            var save = await FindById(id, type);
            if (save is null) return null;

            if (newCode || save.ShareCode is null) save.ShareCode = PostRules.NewCode();
            await saveRepository.SaveChangeAsync();
            return save;
        }

        public async Task<Save?> Unshare(Guid id, SaveType type)
        {
            var save = await FindById(id, type);
            if (save is null) return null;

            save.ShareCode = null;
            await saveRepository.SaveChangeAsync();
            return save;
        }

        public Task<Save?> FindShared(string code) => saveRepository.GetShared(code);

        public async Task<Save?> Rename(Guid id, SaveType type, string name)
        {
            var save = await FindById(id, type);
            if (save is null) return null;

            save.Name = name.Trim();
            await saveRepository.SaveChangeAsync();
            return save;
        }

        public async Task<Save?> Delete(Guid id, SaveType type)
        {
            var save = await FindById(id, type, true);
            if (save is null) return null;

            await saveRepository.RemoveAsync(save);
            await saveRepository.SaveChangeAsync();
            return save;
        }

        private static DateTime AsUtc(DateTime time) => time.Kind switch
        {
            DateTimeKind.Utc => time,
            DateTimeKind.Local => time.ToUniversalTime(),
            _ => DateTime.SpecifyKind(time, DateTimeKind.Utc),
        };
    }
}
