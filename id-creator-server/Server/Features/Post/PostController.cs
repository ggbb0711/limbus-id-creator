using Microsoft.AspNetCore.Mvc.ModelBinding;
using Server.Shared.Authorization;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using Server.Features.Comment.Service;
using Server.Features.Post.DTO;
using Server.Features.Post.Enum;
using Server.Features.Post.Repository;
using Server.Features.Post.Service;
using Server.Shared.Exception;
using Server.Shared.Filter;
using Server.Shared.Http;
using Server.Shared.Model;

namespace Server.Features.Post
{
    [Route("API/[controller]")]
    [EnableCors("AllowOrigin")]
    public class PostController(IPostService postService, IPostViewService postViewService, ICommentService commentService, IPostCardBuilder postCardBuilder, IMapper mapper) : Controller
    {

        [HttpPost("")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        [ValidationFilter<PostRequestDTO>]
        public async Task<ActionResult<PostResponseDTO>> CreateNewPost([FromBody] PostRequestDTO newPost)
        {
            var userId = User.GetRequiredUserId();
            var post = mapper.Map<PostModel>(newPost);
            post.UserId = userId;
            post.Cards = await postCardBuilder.BuildAsync(userId, newPost.Cards, newPost.Slides);
            var addedPost = await postService.CreatePost(post);
            return Ok(ApiResponse<PostResponseDTO>.Ok(mapper.Map<PostResponseDTO>(addedPost), "Post created successfully"));
        }

        [HttpGet("{PostId:guid}")]
        public async Task<ActionResult<PostResponseDTO>> GetPost(Guid postId) =>
            await Present(await postService.GetPostById(postId));

        [HttpGet("Code/{code}")]
        public async Task<ActionResult<PostResponseDTO>> GetPostByCode(string code) =>
            await Present(await postService.GetPostByCode(code));

        [HttpPost("{PostId:guid}/Refresh")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        public async Task<ActionResult<PostResponseDTO>> Refresh(Guid postId, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PostRefreshRequestDTO? body = null)
        {
            var post = await FindOwnedPost(postId, User.GetRequiredUserId());
            await postCardBuilder.RefreshAsync(post, body?.AddPageIds);
            var updated = await postService.SaveEdit(post);
            return Ok(ApiResponse<PostResponseDTO>.Ok(mapper.Map<PostResponseDTO>(updated), "Post updated successfully"));
        }

        private async Task<ActionResult<PostResponseDTO>> Present(PostModel? foundPost)
        {
            Guid? viewerId = User.TryGetUserId(out var userId) ? userId : null;
            if (foundPost == null) throw new NotFoundException(ApiErrors.PostNotFound);
            if (foundPost.IsHidden())
                throw new GoneException(ApiErrors.PostRemoved);
            if (foundPost.User.IsBanned())
                throw new GoneException(ApiErrors.PostAuthorBanned);
            var postResponse = mapper.Map<PostResponseDTO>(foundPost);
            postResponse.ViewCount = await postViewService.LogView(new PostView()
            {
                PostId = postResponse.Id,
                UserId = viewerId
            });
            postResponse.CommentCount = commentService.GetCommentCount(postResponse.Id);
            return Ok(ApiResponse<PostResponseDTO>.Ok(postResponse));
        }

        [HttpPut("{PostId:guid}")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        [ValidationFilter<PostUpdateRequestDTO>]
        public async Task<ActionResult<PostResponseDTO>> UpdatePost(Guid postId, [FromBody] PostUpdateRequestDTO body)
        {
            var userId = User.GetRequiredUserId();
            var post = await FindOwnedPost(postId, userId);
            var cards = new List<PostCard>();
            foreach (var request in body.Cards)
            {
                if (request.CardId is Guid cardId)
                {
                    cards.Add(post.Cards.FirstOrDefault(c => c.Id == cardId)
                        ?? throw new BadRequestException(ApiErrors.PostCardNotFound));
                    continue;
                }
                var save = await postCardBuilder.FindOwnedSave(userId, request.SaveId!.Value, request.Type!.Value);
                List<Guid> pageIds = body.Slides.Count == 0
                    ? [.. save.Card!.Pages.OrderBy(p => p.Position).Select(p => p.Id)]
                    : [.. body.Slides.Where(s => s.CardId == null && s.SaveId == request.SaveId).Select(s => s.PageId!.Value)];
                cards.Add(postCardBuilder.FromSave(save, pageIds));
            }
            List<PostSlide>? slides = body.Slides.Count == 0 ? null : [.. body.Slides.Select(request => request.CardId is Guid cardId
                ? post.Slides.FirstOrDefault(s => (s.PostCardId == cardId || s.Card?.Id == cardId) && s.PageId == request.PageId)
                    ?? throw new BadRequestException(ApiErrors.PostPageNotFound)
                : cards.Where(card => !post.Cards.Contains(card) && card.SaveId == request.SaveId)
                    .SelectMany(card => card.Slides).First(s => s.PageId == request.PageId))];
            var updated = await postService.UpdatePost(post, body.Description, body.Tags, cards, slides);
            var response = mapper.Map<PostResponseDTO>(updated);
            return Ok(ApiResponse<PostResponseDTO>.Ok(response, "Post updated successfully"));
        }

        [HttpDelete("{PostId:guid}")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        public async Task<ActionResult<ApiResponse<Guid>>> DeletePost(Guid postId)
        {
            var post = await FindOwnedPost(postId, User.GetRequiredUserId());
            await postService.RemovePost(post);
            return Ok(ApiResponse<Guid>.Ok(post.Id, "Post deleted successfully"));
        }

        private async Task<PostModel> FindOwnedPost(Guid postId, Guid userId)
        {
            var post = await postService.GetPostById(postId)
                ?? throw new NotFoundException(ApiErrors.PostNotFound);
            if (post.IsHidden())
                throw new GoneException(ApiErrors.PostRemoved);
            if (post.UserId != userId)
                throw new ForbiddenException(ApiErrors.ResourceNotOwned);
            return post;
        }

        [HttpGet("")]
        public async Task<ActionResult<PostListResponseDTO>> GetPosts([FromQuery] SearchPostOption option)
        {
            var foundPost = await postService.FindPosts(option);
            List<Guid> postIds = [.. foundPost.Select(p => p.Id)];
            var withCards = await postService.GetPostIdsWithCards(postIds);
            var viewCounts = await postViewService.GetViewCounts(postIds);
            var commentCounts = await commentService.GetCommentCounts(postIds);
            var postListResponse = new PostListResponseDTO()
            {
                List = [.. foundPost.Select(p=>
                {
                    var postResponse = mapper.Map<PostListItemDTO>(p, opt => opt.Items[PostProfile.PostIdsWithCards] = withCards);
                    postResponse.ViewCount = viewCounts.GetValueOrDefault(postResponse.Id);
                    postResponse.CommentCount = commentCounts.GetValueOrDefault(postResponse.Id);
                    return postResponse;
                })],
                Total = postService.GetPostCount(option)
            };
            return Ok(ApiResponse<PostListResponseDTO>.Ok(postListResponse));
        }
    }
}