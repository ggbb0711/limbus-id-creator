using Server.Shared.Authorization;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using Server.Features.Comment.Service;
using Server.Features.Post.DTO;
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
            var cards = await postCardBuilder.BuildAsync(userId, newPost.Cards);
            post.Cards = cards;
            post.Images = [.. cards.Select((card, position) => new PostImage { Position = position, ImageObjId = card.PreviewId!.Value, Image = card.Preview! })];
            var addedPost = await postService.CreatePost(post);
            return Ok(ApiResponse<PostResponseDTO>.Ok(mapper.Map<PostResponseDTO>(addedPost), "Post created successfully"));
        }

        [HttpGet("{PostId}")]
        public async Task<ActionResult<PostResponseDTO>> GetPost(Guid postId)
        {
            Guid? viewerId = User.TryGetUserId(out var userId) ? userId : null;

            var foundPost = await postService.GetPostById(postId)
                ?? throw new NotFoundException(ApiErrors.PostNotFound);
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

        [HttpPut("{PostId}")]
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
                var built = await postCardBuilder.BuildAsync(userId, [new PostCardRequestDTO { SaveId = request.SaveId!.Value, Type = request.Type!.Value }]);
                cards.Add(built[0]);
            }
            var updated = await postService.UpdatePost(post, body.Description, body.Tags, cards);
            var response = mapper.Map<PostResponseDTO>(updated);
            return Ok(ApiResponse<PostResponseDTO>.Ok(response, "Post updated successfully"));
        }

        [HttpDelete("{PostId}")]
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