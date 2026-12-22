using System.Text.Json;
using System.Text.Json.Serialization;
using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.Data
{
    public static class SaveJson
    {
        public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
        {
            Converters = { new JsonStringEnumConverter() },
        };

        public static string Write<T>(T value) => JsonSerializer.Serialize(value, Options);

        public static T Read<T>(string json) where T : new() =>
            JsonSerializer.Deserialize<T>(json, Options) ?? new T();

        public static string Normalize(string json, Type type) =>
            JsonSerializer.Serialize(JsonSerializer.Deserialize(json, type, Options) ?? Activator.CreateInstance(type), type, Options);

        public static Type StatsTypeOf(SaveType type) => type == SaveType.Identity ? typeof(IdentityStats) : typeof(EgoStats);

        public static Type DataTypeOf(SkillType type) => type switch
        {
            SkillType.OffenseSkill => typeof(OffenseSkillData),
            SkillType.DefenseSkill => typeof(DefenseSkillData),
            SkillType.PassiveSkill => typeof(PassiveSkillData),
            SkillType.CustomEffect => typeof(CustomEffectData),
            _ => typeof(MentalEffectData),
        };
    }

    public class SinValues
    {
        public double Wrath { get; set; }
        public double Lust { get; set; }
        public double Sloth { get; set; }
        public double Gluttony { get; set; }
        public double Gloom { get; set; }
        public double Pride { get; set; }
        public double Envy { get; set; }
    }

    public class Trait
    {
        public string Value { get; set; } = "";
        public bool Crossed { get; set; }
    }

    public class IdentityStats
    {
        public double HP { get; set; }
        public double MinSpeed { get; set; }
        public double MaxSpeed { get; set; }
        public double DefenseLevel { get; set; }
        public string StaggerResist { get; set; } = "";
        public double SlashResistant { get; set; }
        public double PierceResistant { get; set; }
        public double BluntResistant { get; set; }
        public Rarity Rarity { get; set; } = Rarity.One;
        public List<Trait> Traits { get; set; } = [];
    }

    public class EgoStats
    {
        public double SanityCost { get; set; }
        public EgoLevel EgoLevel { get; set; } = EgoLevel.ZAYIN;
        public SinValues SinCost { get; set; } = new();
        public SinValues SinResistant { get; set; } = new();
    }

    public abstract class ActiveSkillData
    {
        public string SkillLabel { get; set; } = "SKILL";
        public string SkillEffect { get; set; } = "";
        public SinAffinity SkillAffinity { get; set; } = SinAffinity.Wrath;
        public DamageType DamageType { get; set; } = DamageType.Slash;
        public SkillFrame SkillFrame { get; set; } = SkillFrame.One;
        public int SkillLevel { get; set; }
        public int SkillAmt { get; set; } = 1;
        public int AtkWeight { get; set; } = 1;
        public int BasePower { get; set; }
        public int CoinNo { get; set; } = 1;
        public int CoinPow { get; set; }
    }

    public class OffenseSkillData : ActiveSkillData { }

    public class DefenseSkillData : ActiveSkillData
    {
        public DefenseType DefenseType { get; set; } = DefenseType.Block;
        public bool ShowDefenseIcon { get; set; } = true;
    }

    public class PassiveSkillData
    {
        public string SkillLabel { get; set; } = "PASSIVE";
        public string SkillEffect { get; set; } = "";
        public SinAffinity Affinity { get; set; } = SinAffinity.Wrath;
        public PassiveRequirement Req { get; set; } = PassiveRequirement.Own;
        public int ReqNo { get; set; } = 1;
        public SinValues ReqOwn { get; set; } = new();
        public SinValues ReqRes { get; set; } = new();
    }

    public class CustomEffectData
    {
        public string Effect { get; set; } = "";
        public string EffectColor { get; set; } = "#F1F1F1";
        public bool IsCoinType { get; set; }
    }

    public class MentalEffectData
    {
        public string Effect { get; set; } = "";
    }
}
