import { ImagePurpose } from "config/imageUpload"
import { SkillDetail, SkillOfType } from "features/cardCreator/types/SkillDetail"
import { SKILL_TYPES, SkillType } from "features/cardCreator/types/SkillTypes"
import { createOffenseSkill } from "features/cardCreator/types/skills/offenseSkill/IOffenseSkill"
import { createDefenseSkill } from "features/cardCreator/types/skills/defenseSkill/IDefenseSkill"
import { createPassiveSkill } from "features/cardCreator/types/skills/passiveSkill/IPassiveSkill"
import { createCustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect"
import { createMentalEffect } from "features/cardCreator/types/skills/mentalEffect/IMentalEffect"

export interface SkillImage<K extends SkillType> {
    purpose: ImagePurpose
    read(skill: SkillOfType<K>): string
    write(skill: SkillOfType<K>, url: string): SkillOfType<K>
}

export interface SkillData<K extends SkillType> {
    readonly type: K
    label: string
    addLabel: string
    icon: string
    tabLabel: string
    create(): SkillOfType<K>
    migrate(raw: Partial<SkillOfType<K>>): SkillOfType<K>
    tabIcon(skill: SkillOfType<K>): string
    image?: SkillImage<K>
}

export const SKILL_DATA = {
    OffenseSkill: {
        type: "OffenseSkill",
        label: "Offensive skill",
        addLabel: "Add offense skill",
        icon: "/Images/stat/stat_attack.webp",
        tabLabel: "Offense skill",
        create: () => createOffenseSkill(),
        migrate: raw => createOffenseSkill({ ...raw, skillFrame: raw.skillFrame || "1" }),
        tabIcon: () => "/Images/stat/stat_attack.webp",
        image: {
            purpose: ImagePurpose.SkillImage,
            read: skill => skill.skillImage,
            write: (skill, url) => ({ ...skill, skillImage: url }),
        },
    },
    DefenseSkill: {
        type: "DefenseSkill",
        label: "Defense skill",
        addLabel: "Add defense skill",
        icon: "/Images/stat/stat_defense.webp",
        tabLabel: "Defense skill",
        create: () => createDefenseSkill(),
        migrate: raw => createDefenseSkill({ ...raw, skillFrame: raw.skillFrame || "1" }),
        tabIcon: () => "/Images/stat/stat_defense.webp",
        image: {
            purpose: ImagePurpose.SkillImage,
            read: skill => skill.skillImage,
            write: (skill, url) => ({ ...skill, skillImage: url }),
        },
    },
    PassiveSkill: {
        type: "PassiveSkill",
        label: "Passive skill",
        addLabel: "Add passive skill",
        icon: "/Images/status-effect/Aggro.webp",
        tabLabel: "Passive skill",
        create: () => createPassiveSkill(),
        migrate: raw => createPassiveSkill(raw),
        tabIcon: () => "/Images/status-effect/Aggro.webp",
    },
    CustomEffect: {
        type: "CustomEffect",
        label: "Custom effect",
        addLabel: "Add custom effect",
        icon: "/Images/status-effect/Discard.webp",
        tabLabel: "Custom effect",
        create: () => createCustomEffect(),
        migrate: raw => createCustomEffect(raw),
        tabIcon: skill => skill.customImg || "/Images/status-effect/Discard.webp",
        image: {
            purpose: ImagePurpose.CustomEffectImage,
            read: skill => skill.customImg,
            write: (skill, url) => ({ ...skill, customImg: url }),
        },
    },
    MentalEffect: {
        type: "MentalEffect",
        label: "Mental effect",
        addLabel: "Add mental effect",
        icon: "/Images/Sanity.webp",
        tabLabel: "Mental effect",
        create: () => createMentalEffect(),
        migrate: raw => createMentalEffect(raw),
        tabIcon: () => "/Images/Sanity.webp",
    },
} satisfies { [K in SkillType]: SkillData<K> }

export const getSkillData = (type: SkillType): SkillData<SkillType> => SKILL_DATA[type]

export const isKnownSkillType = (type: unknown): type is SkillType =>
    typeof type === "string" && (SKILL_TYPES as readonly string[]).includes(type)

export function migrateSkill(skill: SkillDetail): SkillDetail {
    return isKnownSkillType(skill.type) ? getSkillData(skill.type).migrate(skill) : skill
}

export const readSkillImage = (skill: SkillDetail): string | undefined =>
    getSkillData(skill.type).image?.read(skill)

export const writeSkillImage = (skill: SkillDetail, url: string): SkillDetail =>
    getSkillData(skill.type).image?.write(skill, url) ?? skill

export const skillImagePurpose = (skill: SkillDetail): ImagePurpose | undefined =>
    getSkillData(skill.type).image?.purpose
