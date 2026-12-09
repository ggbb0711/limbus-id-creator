import { SKILL_DATA } from "features/cardCreator/skills/skillData"
import { SkillDetail, isSkillType } from "features/cardCreator/types/SkillDetail"
import { StatusEffectInfo, fromCustomEffect } from "features/cardCreator/types/StatusEffectInfo"
import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { baseStatusEffect, baseStatusEffectInfoOf } from "./BaseStatusEffect"
import { escapeHtml } from "./escapeHtml"
import { CUSTOM_COIN_EFFECT_COUNT, customCoinEffectHtml, customEffectHtml, toKeywordKey } from "./keywords"

export enum StatusEffectIdKind {
    Base = "base",
    Custom = "ce",
}

export const STATUS_EFFECT_ATTRIBUTE = "data-status-effect"
export const STATUS_EFFECT_NAME_ATTRIBUTE = "data-name"
const COIN_PREFIX = "coin_"

export interface StatusEffectId {
    kind: StatusEffectIdKind
    key: string
    coinNo?: number
}

export interface StatusEffectEntry {
    id: string
    name: string
    html: string
    info?: StatusEffectInfo
}

export interface StatusEffectIndex {
    byId: ReadonlyMap<string, StatusEffectEntry>
    idByKeyword: ReadonlyMap<string, string>
}

export interface StatusEffectUsage {
    inputId: string
    label: string
    count: number
}

const ID_PATTERN = new RegExp(`^(${Object.values(StatusEffectIdKind).join("|")}):([\\w-]+)(?::${COIN_PREFIX}(\\d+))?$`)

export function parseStatusEffectId(value: string): StatusEffectId | null {
    const match = value.match(ID_PATTERN)
    if (!match) return null
    const [, kind, key, coin] = match
    if (kind === StatusEffectIdKind.Base) return coin ? null : { kind: StatusEffectIdKind.Base, key }
    return coin ? { kind: StatusEffectIdKind.Custom, key, coinNo: Number(coin) } : { kind: StatusEffectIdKind.Custom, key }
}

export const baseStatusEffectId = (key: string): string => `${StatusEffectIdKind.Base}:${key}`

export const customEffectId = (inputId: string, coinNo?: number): string =>
    `${StatusEffectIdKind.Custom}:${inputId}${coinNo ? `:${COIN_PREFIX}${coinNo}` : ""}`

export const statusEffectIdSpan = (id: string, name: string): string =>
    `<span ${STATUS_EFFECT_ATTRIBUTE}="${id}" ${STATUS_EFFECT_NAME_ATTRIBUTE}="${escapeHtml(name)}"></span>`

let baseEntries: StatusEffectEntry[] | null = null

const baseStatusEffectEntries = (): StatusEffectEntry[] => baseEntries ??= Object.entries(baseStatusEffect).map(([key, html]) => {
    const info = baseStatusEffectInfoOf(key)
    return { id: baseStatusEffectId(key), name: info?.name ?? key, html, info }
})

function customEffectEntries(effect: ICustomEffect): StatusEffectEntry[] {
    const info = fromCustomEffect(effect)
    const entries = [{ id: customEffectId(effect.inputId), name: effect.name, html: customEffectHtml(effect), info }]
    if (!effect.isCoinType) return entries
    const statusKey = toKeywordKey(effect.name)
    for (let coinNo = 1; coinNo <= CUSTOM_COIN_EFFECT_COUNT; coinNo++) {
        entries.push({ id: customEffectId(effect.inputId, coinNo), name: effect.name, html: customCoinEffectHtml(effect, statusKey, coinNo), info })
    }
    return entries
}

function keywordOf(entry: StatusEffectEntry): string | null {
    if (!entry.name.trim()) return null
    const id = parseStatusEffectId(entry.id)
    if (id?.kind === StatusEffectIdKind.Base) return id.key
    return id?.coinNo ? `${COIN_PREFIX}${id.coinNo}_${toKeywordKey(entry.name)}` : toKeywordKey(entry.name)
}

export function buildStatusEffectIndex(customEffects: readonly ICustomEffect[]): StatusEffectIndex {
    const entries = [...baseStatusEffectEntries(), ...customEffects.flatMap(customEffectEntries)]
    const byId = new Map(entries.map(entry => [entry.id, entry]))
    const idByKeyword = new Map<string, string>()
    entries.forEach(entry => {
        const keyword = keywordOf(entry)
        if (keyword) idByKeyword.set(keyword, entry.id)
    })
    const index = { byId, idByKeyword }
    byId.forEach(entry => {
        if (entry.info && parseStatusEffectId(entry.id)?.kind === StatusEffectIdKind.Custom) {
            entry.info = { ...entry.info, description: renderStatusEffects(entry.info.description, index) }
        }
    })
    return index
}

const EMPTY_SPAN_PATTERN = /<span\b([^>]*)>\s*<\/span>/g

const attributeOf = (attributes: string, name: string): string | undefined =>
    attributes.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`))?.slice(1).find(value => value !== undefined)

const NAMED_ENTITIES: Record<string, string> = { amp: "&", quot: "\"", apos: "'", lt: "<", gt: ">", nbsp: " " }

const decodeEntities = (value: string) => value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? entity
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1))
    return point <= 0x10ffff ? String.fromCodePoint(point) : entity
})

export function renderStatusEffects(html: string, index: StatusEffectIndex): string {
    if (!html.includes(STATUS_EFFECT_ATTRIBUTE)) return html
    return html.replace(EMPTY_SPAN_PATTERN, (span, attributes: string) => {
        const id = attributeOf(attributes, STATUS_EFFECT_ATTRIBUTE) ?? ""
        if (!parseStatusEffectId(id)) return span
        const entry = index.byId.get(id)
        if (entry) return `<span ${STATUS_EFFECT_ATTRIBUTE}="${id}">${entry.html}</span>`
        return `[${escapeHtml(decodeEntities(attributeOf(attributes, STATUS_EFFECT_NAME_ATTRIBUTE) ?? "") || id)}]`
    })
}

export const effectHtmlOf = (skill: SkillDetail): string =>
    "skillEffect" in skill ? skill.skillEffect : "effect" in skill ? skill.effect : ""

function legacyIdOf(span: Element, index: StatusEffectIndex, idByHtml: ReadonlyMap<string, string>): string | null {
    const byHtml = idByHtml.get(sanitizeCardHtml(span.getAttribute(STATUS_EFFECT_ATTRIBUTE) ?? ""))
        ?? idByHtml.get(sanitizeCardHtml(span.innerHTML))
    if (byHtml) return byHtml
    if (span.querySelector("[data-custom-coin-effect]")) return null
    return index.idByKeyword.get(toKeywordKey((span.textContent ?? "").replace(/\s+/g, " ").trim())) ?? null
}

function migrateHtml(html: string, index: StatusEffectIndex, idByHtml: ReadonlyMap<string, string>): string {
    if (typeof document === "undefined" || !html.includes(STATUS_EFFECT_ATTRIBUTE)) return html
    const template = document.createElement("template")
    template.innerHTML = html
    let changed = false
    template.content.querySelectorAll(`span[${STATUS_EFFECT_ATTRIBUTE}]`).forEach(span => {
        if (parseStatusEffectId(span.getAttribute(STATUS_EFFECT_ATTRIBUTE) ?? "")) return
        const id = legacyIdOf(span, index, idByHtml)
        if (!id) return
        span.outerHTML = statusEffectIdSpan(id, index.byId.get(id)?.name ?? "")
        changed = true
    })
    return changed ? template.innerHTML : html
}

function migrateSkill(skill: SkillDetail, migrate: (html: string) => string): SkillDetail {
    if ("skillEffect" in skill) {
        const skillEffect = migrate(skill.skillEffect)
        return skillEffect === skill.skillEffect ? skill : { ...skill, skillEffect }
    }
    if ("effect" in skill) {
        const effect = migrate(skill.effect)
        return effect === skill.effect ? skill : { ...skill, effect }
    }
    return skill
}

export function migrateLegacyStatusEffects(skills: SkillDetail[]): SkillDetail[] {
    const index = buildStatusEffectIndex(skills.filter(isSkillType("CustomEffect")))
    const idByHtml = new Map<string, string>()
    index.byId.forEach(entry => {
        const html = sanitizeCardHtml(entry.html)
        if (entry.name.trim() && !idByHtml.has(html)) idByHtml.set(html, entry.id)
    })
    const migrated = skills.map(skill => migrateSkill(skill, html => migrateHtml(html, index, idByHtml)))
    return migrated.every((skill, i) => skill === skills[i]) ? skills : migrated
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function findCustomEffectUsages(skills: readonly SkillDetail[], inputId: string): StatusEffectUsage[] {
    const pattern = new RegExp(`${STATUS_EFFECT_ATTRIBUTE}=["']${escapeRegExp(customEffectId(inputId))}(?::${COIN_PREFIX}\\d+)?["']`, "g")
    return skills.flatMap(skill => {
        if (skill.inputId === inputId) return []
        const count = effectHtmlOf(skill).match(pattern)?.length ?? 0
        const label = ("name" in skill ? skill.name.trim() : "") || SKILL_DATA[skill.type].tabLabel
        return count > 0 ? [{ inputId: skill.inputId, label, count }] : []
    })
}
