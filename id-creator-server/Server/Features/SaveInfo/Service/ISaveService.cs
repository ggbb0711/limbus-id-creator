using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Repository;
using Server.Shared.Model;

namespace Server.Features.SaveInfo.Service
{
    public interface ISaveService
    {
        Task<Save> Create(Save save, IReadOnlyDictionary<string, Guid> imageIds);
        Task<Save?> FindById(Guid id, SaveType type, bool includeCard = false);
        Task<List<Save>> Find(SearchSaveParams option);
        Task<int> Count(SearchSaveParams option);
        Task<Save?> Update(Save incoming, IReadOnlyDictionary<string, Guid> imageIds, DateTime? expectedSaveTime);
        Task<Save?> Rename(Guid id, SaveType type, string name);
        Task<Save?> Delete(Guid id, SaveType type);
        Task<Save?> Share(Guid id, SaveType type, bool newCode);
        Task<Save?> Unshare(Guid id, SaveType type);
        Task<Save?> FindShared(string code);
    }
}
