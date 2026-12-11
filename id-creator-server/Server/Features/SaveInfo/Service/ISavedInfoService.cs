using Server.Features.SaveInfo.Repository;
using Server.Shared.Model.Interface;

namespace Server.Features.SaveInfo.Service
{
    public interface ISavedInfoService<SaveEntry, SavePayload>
    where SaveEntry : ISavedEntry<SavePayload>
    where SavePayload: ISavedPayload
    {
        Task<SaveEntry> CreateSavedInfo(SaveEntry newSave, IReadOnlyDictionary<string, Guid> imageIds);
        Task<SaveEntry?> FindSavedInfoById(Guid Id,bool includeSkill=false);
        Task<List<SaveEntry>> FindSavedInfos(SearchSaveParams option);
        Task<int> CountSavedInfos(SearchSaveParams option);
        Task<SaveEntry?> UpdateSavedInfo(SaveEntry newSave, IReadOnlyDictionary<string, Guid> imageIds, DateTime? expectedSaveTime);
        Task<SaveEntry?> RenameSavedInfo(Guid id, string name);
        Task<SaveEntry?> DeleteSavedInfo(Guid Id);
    }
}
