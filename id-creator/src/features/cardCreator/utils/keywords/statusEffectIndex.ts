import { CardHtmlAttribute } from "config/cardHtml"
import { StatusEffectInfo, fromCustomEffect } from "features/cardCreator/types/StatusEffectInfo"
import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect"
import { baseStatusEffect, baseStatusEffectInfoOf } from "./BaseStatusEffect"
import { escapeHtml, unescapeHtml } from "./escapeHtml"
import { CUSTOM_COIN_EFFECT_COUNT, customCoinEffectHtml, customEffectHtml, toKeywordKey } from "./keywords"
import { COIN_PREFIX, StatusEffectIdType, baseStatusEffectId, customEffectId, isStatusEffectId, parseStatusEffectId } from "./statusEffectIds"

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
    if (id?.type === StatusEffectIdType.Base) return id.key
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
        if (entry.info && parseStatusEffectId(entry.id)?.type === StatusEffectIdType.Custom) {
            entry.info = { ...entry.info, description: renderStatusEffects(entry.info.description, index) }
        }
    })
    return index
}

const EMPTY_SPAN_PATTERN = /<span\b((?:[^>"']|"[^"]*"|'[^']*')*)>\s*<\/span>/g

function attributeOf(attributes: string, name: string): string | undefined {
    const value = attributes.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`))?.slice(1).find(value => value !== undefined)
    return value === undefined ? undefined : unescapeHtml(value)
}

export function renderStatusEffects(html: string, index: StatusEffectIndex): string {
    if (!html.includes(CardHtmlAttribute.StatusEffect)) return html
    return html.replace(EMPTY_SPAN_PATTERN, (span, attributes: string) => {
        const id = attributeOf(attributes, CardHtmlAttribute.StatusEffect) ?? null
        if (!isStatusEffectId(id)) return span
        const entry = index.byId.get(id)
        if (entry) return `<span ${CardHtmlAttribute.StatusEffect}="${escapeHtml(id)}">${entry.html}</span>`
        return `[${escapeHtml(attributeOf(attributes, CardHtmlAttribute.StatusEffectName) || id)}]`
    })
}
