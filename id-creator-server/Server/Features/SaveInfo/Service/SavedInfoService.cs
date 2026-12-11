using System.Linq.Expressions;
using Server.Features.Images.Service;
using Server.Features.SaveInfo.Repository;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Model.Interface;

namespace Server.Features.SaveInfo.Service
{
    public class SavedInfoService<TEntry, TPayload>(
        ISaveInfoRepository<TEntry,TPayload> saveRepository,
        ISavedSkillRepository savedSkillRepository,
        IImageResolveService imageResolveService
    ) : ISavedInfoService<TEntry,TPayload>
        where TEntry : class, ISavedEntry<TPayload>
        where TPayload : class, ISavedPayload
    {
        private readonly ISaveInfoRepository<TEntry,TPayload> _saveRepository = saveRepository;
        private readonly ISavedSkillRepository _savedSkillRepository = savedSkillRepository;
        public async Task<TEntry> CreateSavedInfo(TEntry newSave, IReadOnlyDictionary<string, Guid> imageIds)
        {
            await imageResolveService.ResolveSlots(newSave.UserId, newSave.ImagesOf(), imageIds);
            newSave.SaveTime = DateTime.UtcNow;
            var newCreatedSaved = await _saveRepository.AddAsync(newSave);
            await _saveRepository.SaveChangeAsync();
            return newCreatedSaved;
        }

        public async Task<TEntry?> DeleteSavedInfo(Guid Id)
        {
            var deleteSave = await _saveRepository.GetByIdAsyncIncludingSaved(Id);
            if(deleteSave != null)
            {
                await _saveRepository.RemoveAsync(deleteSave);
                await _saveRepository.SaveChangeAsync();
            }
            return deleteSave;
        }

        public async Task<TEntry?> FindSavedInfoById(Guid Id,bool includeSkill=false)
        {
            if(includeSkill) return await _saveRepository.GetByIdAsyncIncludingSaved(Id);
            return await _saveRepository.GetByIdAsync(Id);
        }

        private static Expression<Func<TEntry, bool>> Matches(SearchSaveParams option) =>
            s => s.Name.Contains(option.Name) && s.UserId == option.UserId;

        public Task<int> CountSavedInfos(SearchSaveParams option) => _saveRepository.CountAsync(Matches(option));

        public async Task<List<TEntry>> FindSavedInfos(SearchSaveParams option)
        {
            return [.. await _saveRepository.FindAsync(new RepositoryGetParams<TEntry>()
            {
                Filter = Matches(option),
                OrderBy = q => q.OrderByDescending(s=>s.SaveTime),
                Skip = option.Page * option.Limit,
                Take = option.Limit,
            })];
        }

        public async Task<TEntry?> UpdateSavedInfo(TEntry newSave, IReadOnlyDictionary<string, Guid> imageIds, DateTime? expectedSaveTime)
        {
            var oldSave = await _saveRepository.GetByIdAsyncIncludingSaved(newSave.Id);
            if(oldSave?.Saved==null||!oldSave.UserId.Equals(newSave.UserId)) return null;
            if (expectedSaveTime is DateTime expected && (AsUtc(oldSave.SaveTime) - AsUtc(expected)).Duration() > SaveTimeTolerance)
                throw new ConflictException(ApiErrors.SaveConflict);

            await imageResolveService.ResolveSlots(newSave.UserId, newSave.ImagesOf(), imageIds);
            await _saveRepository.MergeSavedInfo(oldSave, newSave);
            oldSave.SaveTime = DateTime.UtcNow;
            await _savedSkillRepository.UpdateSavedSkill(oldSave.Saved.Skill, newSave.Saved.Skill);
            await _saveRepository.SaveChangeAsync();
            return oldSave;
        }

        public async Task<TEntry?> RenameSavedInfo(Guid id, string name)
        {
            var save = await _saveRepository.GetByIdAsync(id);
            if (save is null) return null;

            save.Name = name.Trim();
            await _saveRepository.SaveChangeAsync();
            return save;
        }

        private static readonly TimeSpan SaveTimeTolerance = TimeSpan.FromMilliseconds(1);

        private static DateTime AsUtc(DateTime time) => time.Kind switch
        {
            DateTimeKind.Utc => time,
            DateTimeKind.Local => time.ToUniversalTime(),
            _ => DateTime.SpecifyKind(time, DateTimeKind.Utc),
        };
    }
}
