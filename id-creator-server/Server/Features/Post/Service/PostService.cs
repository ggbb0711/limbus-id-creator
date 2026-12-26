using Microsoft.IdentityModel.Tokens;
using Server.Features.Comment.Repository;
using Server.Features.Post.Enum;
using Server.Shared.Exception;
using Server.Features.Post.Repository;
using Server.Shared.Http;
using Server.Shared.Model;

namespace Server.Features.Post.Service
{
    public class PostService(IPostRepository postRepository, ICommentRepository commentRepository, TimeProvider clock) : IPostService
    {
        public async Task<PostModel> CreatePost(PostModel newPost)
        {
            newPost.Code = PostRules.NewCode();
            newPost.Slug = PostRules.Slug(newPost.Title);
            newPost.Slides = [.. newPost.Cards.SelectMany(card => card.Slides).OrderBy(slide => slide.Position)];
            await postRepository.AddAsync(newPost);
            await postRepository.SaveChangeAsync();
            return await postRepository.GetWithCards(newPost.Id) ?? newPost;
        }

        public async Task<PostModel?> GetPostById(Guid postId)
        {
            return await postRepository.GetWithCards(postId);
        }

        public Task<PostModel?> GetPostByCode(string code) => postRepository.GetByCode(code);

        public async Task<List<PostModel>> FindPosts(SearchPostOption option)
        {
            return [.. await postRepository.FindAsync(new RepositoryGetParams<PostModel>()
            {
                Filter = p=>(p.Title.Contains(option.Title) || option.Title.IsNullOrEmpty())
                    &&(option.UserId == Guid.Empty||option.UserId == p.UserId)
                    &&(option.Tag.Count<1||option.Tag.All(t=>p.Tags.Select(t=>t.TagName).Contains(t)))
                    &&(option.ExcludeIds.Count<1||!option.ExcludeIds.Contains(p.Id))
                    &&(option.SaveIds.Count<1||p.Cards.Any(c=>c.SaveId != null && option.SaveIds.Contains(c.SaveId.Value)))
                    && !p.IsRemoved && p.IsActive,
                IncludeProperties = option.IncludeCards ? "Cards" : "",
                OrderBy = query => (option.SortedBy switch
                    {
                        PostSortOption.Title => query.OrderBy(p => p.Title),
                        PostSortOption.MostViewed => query.OrderByDescending(p => p.Views.Count),
                        PostSortOption.MostCommented => query.OrderByDescending(p => commentRepository.GetCommentCount(p.Id)),
                        PostSortOption.Earliest => query.OrderBy(p => p.CreatedAt),
                        _ => query.OrderByDescending(p => p.CreatedAt),
                    }).ThenBy(p => p.Id),
                Skip = option.limit * option.page,
                Take = option.limit
            })];
        }

        public int GetPostCount(SearchPostOption option)
        {
            return postRepository.GetPostCount(option);
        }

        public async Task<Dictionary<Guid, List<PostModel>>> FindPostsBySave(IReadOnlyCollection<Guid> saveIds)
        {
            if (saveIds.Count == 0) return [];
            var posts = await FindPosts(new SearchPostOption { SaveIds = [.. saveIds], IncludeCards = true, limit = int.MaxValue });
            return posts
                .SelectMany(post => post.Cards
                    .Where(c => c.SaveId != null && saveIds.Contains(c.SaveId.Value))
                    .Select(c => (SaveId: c.SaveId!.Value, Post: post)))
                .DistinctBy(x => (x.SaveId, x.Post.Id))
                .GroupBy(x => x.SaveId)
                .ToDictionary(g => g.Key, g => g.Select(x => x.Post).ToList());
        }

        public async Task UnlinkSave(Guid saveId)
        {
            var posts = await postRepository.FindAsync(new RepositoryGetParams<PostModel>()
            {
                Filter = p => p.Cards.Any(c => c.SaveId == saveId),
                IncludeProperties = "Cards",
                Take = int.MaxValue,
            });
            foreach (var card in posts.SelectMany(p => p.Cards).Where(c => c.SaveId == saveId))
                card.SaveId = null;
            await postRepository.SaveChangeAsync();
        }

        public async Task<PostModel> UpdatePost(PostModel post, string description, IReadOnlyList<string> tags, IReadOnlyList<PostCard> cards, IReadOnlyList<PostSlide>? slides)
        {
            post.Description = description;
            ReplaceTags(post, tags);
            if (slides == null) ReplaceCards(post, cards);
            else ReplaceSlides(post, cards, slides);
            return await SaveEdit(post);
        }

        public async Task<PostModel> SaveEdit(PostModel post)
        {
            post.EditedAt = clock.GetUtcNow().UtcDateTime;
            await postRepository.SaveChangeAsync();
            return post;
        }

        public async Task RemovePost(PostModel post)
        {
            post.IsRemoved = true;
            await postRepository.SaveChangeAsync();
        }

        private static void ReplaceTags(PostModel post, IReadOnlyList<string> tags)
        {
            var wanted = tags.Distinct().ToList();
            foreach (var tag in post.Tags.Where(t => !wanted.Contains(t.TagName)).ToList())
                post.Tags.Remove(tag);
            var existing = post.Tags.Select(t => t.TagName).ToHashSet();
            foreach (var name in wanted.Where(name => !existing.Contains(name)))
                post.Tags.Add(new Tag { Id = Guid.Empty, TagName = name });
        }

        private static void ReplaceCards(PostModel post, IReadOnlyList<PostCard> cards)
        {
            foreach (var card in post.Cards.Where(c => !cards.Contains(c)).ToList())
            {
                foreach (var slide in post.Slides.Where(s => s.PostCardId == card.Id).ToList())
                    post.Slides.Remove(slide);
                post.Cards.Remove(card);
            }
            var slides = cards.SelectMany(card => post.Cards.Contains(card)
                ? post.Slides.Where(s => s.PostCardId == card.Id).OrderBy(s => s.Position)
                : card.Slides.OrderBy(s => s.Position)).ToList();
            if (slides.Count > PostRules.MaxSlides) throw new BadRequestException(ApiErrors.PostTooManySlides);
            foreach (var card in cards.Where(card => !post.Cards.Contains(card)))
                post.Cards.Add(card);
            for (var position = 0; position < slides.Count; position++)
            {
                slides[position].Position = position;
                if (!post.Slides.Contains(slides[position])) post.Slides.Add(slides[position]);
            }
        }

        private static void ReplaceSlides(PostModel post, IReadOnlyList<PostCard> cards, IReadOnlyList<PostSlide> slides)
        {
            if (slides.Count > PostRules.MaxSlides) throw new BadRequestException(ApiErrors.PostTooManySlides);
            foreach (var card in post.Cards.Where(c => !cards.Contains(c)).ToList())
                post.Cards.Remove(card);
            foreach (var slide in post.Slides.Where(s => (s.PostCardId != null || s.Card != null) && !slides.Contains(s)).ToList())
                post.Slides.Remove(slide);
            foreach (var card in cards.Where(card => !post.Cards.Contains(card)))
                post.Cards.Add(card);
            for (var position = 0; position < slides.Count; position++)
            {
                slides[position].Position = position;
                if (!post.Slides.Contains(slides[position])) post.Slides.Add(slides[position]);
            }
            var next = slides.Count;
            foreach (var slide in post.Slides.Where(s => !slides.Contains(s)).OrderBy(s => s.Position).ToList())
                slide.Position = next++;
        }

        public Task<IReadOnlyCollection<Guid>> GetPostIdsWithCards(IReadOnlyCollection<Guid> postIds) =>
            postRepository.GetPostIdsWithCards(postIds);

    }
}
