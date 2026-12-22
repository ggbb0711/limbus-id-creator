import { SINNER_DEFINITIONS, sinnerIconSrc } from "config/sinners"

export const SIN_AFFINITIES = ["Wrath", "Lust", "Sloth", "Gluttony", "Gloom", "Pride", "Envy"] as const
export type Sin = typeof SIN_AFFINITIES[number]
export type SinAffinity = Sin | "None"

export type SinKey = Lowercase<Sin>
export const toSinKey = (sin: Sin): SinKey => sin.toLowerCase() as SinKey
export const SIN_KEYS = SIN_AFFINITIES.map(toSinKey)
export type SinRecord<T = number> = Record<SinKey, T>

export const DAMAGE_TYPES = ["Slash", "Pierce", "Blunt"] as const
export type DamageType = typeof DAMAGE_TYPES[number]

export const DEFENSE_TYPES = ["Block", "Dodge", "Counter", "ClashableCounter", "ClashableGuard"] as const
export type DefenseType = typeof DEFENSE_TYPES[number]

export const SKILL_FRAMES = ["1", "2", "3"] as const
export type SkillFrame = typeof SKILL_FRAMES[number]

export const EGO_LEVELS = ["ZAYIN", "TETH", "HE", "WAW", "ALEPH", "UNDEFINED"] as const
export type EgoLevel = typeof EGO_LEVELS[number]

export const PASSIVE_REQUIREMENTS = ["Own", "Res", "None"] as const
export type PassiveRequirement = typeof PASSIVE_REQUIREMENTS[number]

export type SaveMode = "ID" | "EGO"

export const SAVE_NAME_MAX_LENGTH = 65

export const MENTAL_EFFECT_DEFAULT_NAME = "Sanity Effects"

export const SPLASH_ART_SCALE = { min: 0.05, max: 3 } as const

export const CARD_FILE_FORMAT = "limbus-id-creator-card"
export const CARD_FILE_EXTENSION = ".json"

export enum SaveLocation {
    Cloud = "Cloud",
    Local = "Local",
}

export const CARD_LAYOUTS = ["Horizontal", "Vertical"] as const
export type CardLayout = typeof CARD_LAYOUTS[number]

export const SPLASH_ART_MODES = ["Beside", "Background", "Hidden"] as const
export type SplashArtMode = typeof SPLASH_ART_MODES[number]

export const MAX_PAGES = 6
export const PAGE_NAME_MAX_LENGTH = 40

export const CARD_SIZE = {
    width: { min: 900, max: 3200, step: 10 },
    height: { min: 700, max: 3000, step: 10 },
} as const

export const createSinRecord = (value: number): SinRecord =>
    Object.fromEntries(SIN_KEYS.map(key => [key, value])) as SinRecord

export interface IconOption {
    src: string
    alt: string
}

export interface SinnerOption extends IconOption {
    color: string
}

export const SINNERS: readonly SinnerOption[] = SINNER_DEFINITIONS.map(({ key, label, colorVar }) => ({
    src: sinnerIconSrc(key),
    alt: label,
    color: `var(${colorVar})`,
}))

export const RARITIES: readonly IconOption[] = [1, 2, 3].map(rank => ({
    src: `/Images/rarity/IDNumber${rank}.webp`,
    alt: `Rarity ${rank}`,
}))

export enum DndItemType {
    CardSkill = "SinnerSkill",
    PageTab = "PageTab",
}

export type SkillDisplay = "Full" | "Short" | "Preview"
