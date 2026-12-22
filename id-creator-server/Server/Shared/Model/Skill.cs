using Server.Features.SaveInfo.Enum;

namespace Server.Shared.Model
{
    public class Skill : TimestampedEntity
    {
        public Guid SaveId { get; set; }
        public Guid Id { get; set; }
        public SkillType Type { get; set; }
        public string Name { get; set; } = "";
        public Guid? ImageId { get; set; }
        public ImageObj? Image { get; set; }
        public string Data { get; set; } = "{}";
    }
}
