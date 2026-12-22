namespace Server.Features.SaveInfo.DTO.Skills
{
    public class RequestCustomEffect : SkillRequestBase
    {
        public string Name { get; set; } = "";
        public string CustomImg { get; set; } = "";
        public Guid CustomImgId { get; set; } = Guid.NewGuid();
        public string EffectColor { get; set; } = "#F1F1F1";
        public string Effect { get; set; } = "";
        public bool IsCoinType { get; set; } = false;

        public override string SkillName() => Name;
        public override string EffectText() => Effect;
    }
}
