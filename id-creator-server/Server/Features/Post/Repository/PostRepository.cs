

using Microsoft.EntityFrameworkCore;
using Server.Features.Post.Enum;
using Server.Shared.Database;
using Server.Shared.Repository;

namespace Server.Features.Post.Repository
{
    public class PostRepository(ServerDbContext ctx) : Repository<PostModel>(ctx), IPostRepository
    {
        protected override IQueryable<PostModel> Query => Set
            .Include(p => p.User).ThenInclude(u => u.UserIcon)
            .Include(p => p.Slides).ThenInclude(s => s.Image)
            .Include(p => p.Tags)
            .AsSplitQuery();

        public Task<PostModel?> GetWithCards(Guid id) =>
            WithCards.FirstOrDefaultAsync(p => p.Id == id);

        public Task<PostModel?> GetByCode(string code) =>
            WithCards.FirstOrDefaultAsync(p => p.Code == code);

        private IQueryable<PostModel> WithCards => Query.Include(p => p.Cards).ThenInclude(c => c.Images);

        public int GetPostCount(SearchPostOption option)
        {
            IQueryable<PostModel> query;
            query = _ctx.Posts.Where(p => (string.IsNullOrEmpty(option.Title) || p.Title.Contains(option.Title))
            && (option.UserId == Guid.Empty || option.UserId == p.UserId)
            && (option.Tag.Count < 1 || option.Tag.All(t => p.Tags.Select(t => t.TagName).Contains(t)))
            && (option.ExcludeIds.Count < 1 || !option.ExcludeIds.Contains(p.Id))
            && !p.IsRemoved && p.IsActive);

            return query.Count();
        }

        public async Task<IReadOnlyCollection<Guid>> GetPostIdsWithCards(IReadOnlyCollection<Guid> postIds) =>
            await _ctx.PostCards
                .Where(c => postIds.Contains(c.PostId))
                .Select(c => c.PostId)
                .Distinct()
                .ToListAsync();
    }
}
