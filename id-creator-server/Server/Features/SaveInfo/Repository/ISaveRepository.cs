using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.SaveInfo.Repository
{
    public interface ISaveRepository : IRepository<Save>
    {
        Task<Save?> GetWithCard(Guid id);
        Task<Save?> GetShared(string code);
        void ReplaceCard(Save tracked, Save incoming);
    }
}
