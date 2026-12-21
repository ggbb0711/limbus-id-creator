import { CardHtmlAttribute } from "config/cardHtml"
import { SkillDetail, isSkillType } from "features/cardCreator/types/SkillDetail"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { toKeywordKey } from "./keywords"
import { effectHtmlOf, isStatusEffectId, statusEffectIdSpan, withEffectHtml } from "./statusEffectIds"
import { StatusEffectIndex, buildStatusEffectIndex } from "./statusEffectIndex"

function legacyChipId(chip: Element, index: StatusEffectIndex, idByHtml: ReadonlyMap<string, string>): string | null {
    const byHtml = idByHtml.get(sanitizeCardHtml(chip.getAttribute(CardHtmlAttribute.StatusEffect) ?? ""))
        ?? idByHtml.get(sanitizeCardHtml(chip.innerHTML))
    if (byHtml) return byHtml
    const isStatusEffectWithIcon = chip.querySelector("img") !== null && chip.querySelector(`[${CardHtmlAttribute.CustomCoinEffect}]`) === null
    if (!isStatusEffectWithIcon) return null
    return index.idByKeyword.get(toKeywordKey((chip.textContent ?? "").replace(/\s+/g, " ").trim())) ?? null
}

function migrateHtml(html: string, index: StatusEffectIndex, idByHtml: ReadonlyMap<string, string>): string {
    if (typeof document === "undefined" || !html.includes(CardHtmlAttribute.StatusEffect)) return html
    const template = document.createElement("template")
    template.innerHTML = html
    let changed = false
    template.content.querySelectorAll(`span[${CardHtmlAttribute.StatusEffect}]`).forEach(chip => {
        const current = chip.getAttribute(CardHtmlAttribute.StatusEffect)
        if (isStatusEffectId(current)) {
            const name = index.byId.get(current)?.name
            if (!name || chip.getAttribute(CardHtmlAttribute.StatusEffectName) === name) return
            chip.setAttribute(CardHtmlAttribute.StatusEffectName, name)
            changed = true
            return
        }
        const id = legacyChipId(chip, index, idByHtml)
        if (!id) return
        chip.outerHTML = statusEffectIdSpan(id, index.byId.get(id)?.name ?? "")
        changed = true
    })
    return changed ? template.innerHTML : html
}

export function migrateLegacyStatusEffects(skills: SkillDetail[]): SkillDetail[] {
    const index = buildStatusEffectIndex(skills.filter(isSkillType("CustomEffect")))
    const idByHtml = new Map<string, string>()
    index.byId.forEach(entry => {
        if (entry.name.trim()) idByHtml.set(sanitizeCardHtml(entry.html), entry.id)
    })
    const migrated = skills.map(skill => withEffectHtml(skill, migrateHtml(effectHtmlOf(skill), index, idByHtml)))
    return migrated.every((skill, i) => skill === skills[i]) ? skills : migrated
}
