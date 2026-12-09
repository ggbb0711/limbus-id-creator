import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { buildLocalKeywords, customCoinEffectHtml, customEffectHtml, replaceKeywordsAsNodes } from './keywords'
import { migrateLegacyStatusEffects } from './legacyStatusEffects'
import { statusEffectIdSpan } from './statusEffectIds'

const cradle = createCustomEffect({ inputId: 'effect-1', name: 'Crimson Cradle', customImg: '/cradle.webp', isCoinType: true })
const legacyChip = (html: string) => replaceKeywordsAsNodes('[key]', { key: html })
const migrate = (skillEffect: string, customEffects = [cradle]) =>
    (migrateLegacyStatusEffects([...customEffects, createOffenseSkill({ skillEffect })]).at(-1) as { skillEffect: string }).skillEffect

describe('migrateLegacyStatusEffects', () => {
    it('turns old inline status effects into ids, matching the look first and the name second', () => {
        const outdatedBase = legacyChip('<span style="color:gray"><img src="/old.png">Slash DMG Down</span>')
        const html = `<p>${legacyChip(customEffectHtml(cradle))} ${legacyChip(customCoinEffectHtml(cradle, 'crimson_cradle', 2))} ${outdatedBase}</p>`

        expect(migrate(html)).toBe(`<p>${statusEffectIdSpan('ce:effect-1', 'Crimson Cradle')} ${statusEffectIdSpan('ce:effect-1:coin_2', 'Crimson Cradle')} ${statusEffectIdSpan('base:slash_dmg_down', 'Slash DMG Down')}</p>`)
    })

    it('keeps custom keywords inline, even one named like a status effect', () => {
        const keywordChip = legacyChip(buildLocalKeywords([{ customKeywordID: 'k1', keyword: 'Burn', color: '#ff0000' }]).burn)
        expect(migrate(`<p>${keywordChip}</p>`)).toBe(`<p>${keywordChip}</p>`)
    })

    it('refreshes the saved name of an id whose effect was renamed', () => {
        expect(migrate(statusEffectIdSpan('ce:effect-1', 'Old Name'))).toBe(statusEffectIdSpan('ce:effect-1', 'Crimson Cradle'))
    })

    it('matches a chip shared by two same-named custom effects to the last one, like the keyword list', () => {
        const twin = { ...cradle, inputId: 'effect-2' }
        expect(migrate(legacyChip(customEffectHtml(cradle)), [cradle, twin])).toBe(statusEffectIdSpan('ce:effect-2', 'Crimson Cradle'))
    })

    it('returns the same skill list when nothing changes', () => {
        const skills = [cradle, createOffenseSkill({ skillEffect: statusEffectIdSpan('base:burn', 'Burn') })]
        expect(migrateLegacyStatusEffects(skills)).toBe(skills)
    })
})
