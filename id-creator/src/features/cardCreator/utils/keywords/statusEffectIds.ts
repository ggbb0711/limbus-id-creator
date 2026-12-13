import { CardHtmlAttribute } from "config/cardHtml"
import { SKILL_DATA } from "features/cardCreator/skills/skillData"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { escapeHtml } from "./escapeHtml"

export enum StatusEffectIdType {
    Base = "base",
    Custom = "ce",
}

export const COIN_PREFIX = "coin_"

export interface StatusEffectId {
    type: StatusEffectIdType
    key: string
    coinNo?: number
}

export interface StatusEffectUsage {
    inputId: string
    label: string
    count: number
}

const idPattern = (type: StatusEffectIdType, key: string) => new RegExp(`^${type}:(${key})(?::${COIN_PREFIX}(\\d+))?$`)

const BASE_ID_PATTERN = idPattern(StatusEffectIdType.Base, `[^\\s"<>]+?`)
const CUSTOM_ID_PATTERN = idPattern(StatusEffectIdType.Custom, `[\\w-]+`)

export function parseStatusEffectId(value: string): StatusEffectId | null {
    const base = value.match(BASE_ID_PATTERN)
    if (base) return base[2] ? null : { type: StatusEffectIdType.Base, key: base[1] }
    const custom = value.match(CUSTOM_ID_PATTERN)
    if (!custom) return null
    const [, key, coin] = custom
    return coin ? { type: StatusEffectIdType.Custom, key, coinNo: Number(coin) } : { type: StatusEffectIdType.Custom, key }
}

export const isStatusEffectId = (value: string | null): value is string => value !== null && parseStatusEffectId(value) !== null

export const baseStatusEffectId = (key: string): string => `${StatusEffectIdType.Base}:${key}`

export const customEffectId = (inputId: string, coinNo?: number): string =>
    `${StatusEffectIdType.Custom}:${inputId}${coinNo ? `:${COIN_PREFIX}${coinNo}` : ""}`

export const statusEffectIdSpan = (id: string, name: string): string =>
    `<span ${CardHtmlAttribute.StatusEffect}="${escapeHtml(id)}" ${CardHtmlAttribute.StatusEffectName}="${escapeHtml(name)}"></span>`

export const effectHtmlOf = (skill: SkillDetail): string =>
    "skillEffect" in skill ? skill.skillEffect : "effect" in skill ? skill.effect : ""

export function withEffectHtml(skill: SkillDetail, html: string): SkillDetail {
    if (html === effectHtmlOf(skill)) return skill
    if ("skillEffect" in skill) return { ...skill, skillEffect: html }
    if ("effect" in skill) return { ...skill, effect: html }
    return skill
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const idAttributePattern = (idPattern: string, flags = "") =>
    new RegExp(`${CardHtmlAttribute.StatusEffect}=["'](${idPattern})["']`, flags)

export function customCoinIdAt(html: string, coinNo: number): string | null {
    return html.match(idAttributePattern(`${StatusEffectIdType.Custom}:[\\w-]+:${COIN_PREFIX}${coinNo}`))?.[1] ?? null
}

export function findCustomEffectUsages(skills: readonly SkillDetail[], inputId: string): StatusEffectUsage[] {
    const pattern = idAttributePattern(`${escapeRegExp(customEffectId(inputId))}(?::${COIN_PREFIX}\\d+)?`, "g")
    return skills.flatMap(skill => {
        if (skill.inputId === inputId) return []
        const count = effectHtmlOf(skill).match(pattern)?.length ?? 0
        const label = ("name" in skill ? skill.name.trim() : "") || SKILL_DATA[skill.type].tabLabel
        return count > 0 ? [{ inputId: skill.inputId, label, count }] : []
    })
}
