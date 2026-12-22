namespace Server.Shared.Model
{
    public class PageSkill
    {
        public Guid SaveId { get; set; }
        public Guid PageId { get; set; }
        public Guid SkillId { get; set; }
        public int Position { get; set; }
        public bool IsHidden { get; set; }
        public bool IsShortened { get; set; }
    }
}
