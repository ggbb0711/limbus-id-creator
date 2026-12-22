using Server.Shared.Model;
using Server.Shared.Repository;

namespace Server.Features.SaveInfo.Repository
{
    public interface ISaveRepository : IRepository<Save>
    {
        Task<Save?> GetWithCard(Guid id);
        void ReplaceCard(Save tracked, Save incoming);
    }
}
