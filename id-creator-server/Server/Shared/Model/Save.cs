using Server.Features.SaveInfo.Enum;

namespace Server.Shared.Model
{
    public class Save : TimestampedEntity
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public User? User { get; set; }
        public SaveType Type { get; set; }
        public string Name { get; set; } = "";
        public DateTime SaveTime { get; set; }
        public SaveCard? Card { get; set; }
        public string? ShareCode { get; set; }
        public bool IsShareRemoved { get; set; }
    }
}
