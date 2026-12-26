namespace Server.Features.Post.DTO
{
    public class LinkedPostDTO
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = "";
        public string Code { get; set; } = "";
        public string Slug { get; set; } = "";
    }
}
