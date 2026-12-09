import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { baseStatusEffect } from './BaseStatusEffect'
import { customCoinEffectHtml, customEffectHtml, replaceKeywordsAsNodes, toKeywordKey } from './keywords'
import {
    StatusEffectIdKind,
    buildStatusEffectIndex,
    findCustomEffectUsages,
    migrateLegacyStatusEffects,
    parseStatusEffectId,
    renderStatusEffects,
    statusEffectIdSpan,
} from './statusEffectIds'

const cradle = createCustomEffect({ inputId: 'effect-1', name: 'Crimson Cradle', customImg: '/cradle.webp', effectColor: '#9F6A3A', isCoinType: true, effect: '<p>Heal</p>' })
const index = buildStatusEffectIndex([cradle])
const legacyChip = (html: string) => replaceKeywordsAsNodes('[key]', { key: html })

describe('parseStatusEffectId', () => {
    it.each([
        ['base:slash_dmg_down', { kind: StatusEffectIdKind.Base, key: 'slash_dmg_down' }],
        ['ce:effect-1', { kind: StatusEffectIdKind.Custom, key: 'effect-1' }],
        ['ce:effect-1:coin_4', { kind: StatusEffectIdKind.Custom, key: 'effect-1', coinNo: 4 }],
    ])('parses %s', (id, expected) => {
        expect(parseStatusEffectId(id)).toEqual(expected)
    })

    it.each(['', 'burn', '<span>Bleed</span>', 'kw:1', 'ce:', 'base:burn:coin_2', 'ce:a"b'])('rejects %p', value => {
        expect(parseStatusEffectId(value)).toBeNull()
    })
})

describe('buildStatusEffectIndex', () => {
    it('finds base effects, custom effects and their coin variants by id and by keyword', () => {
        expect(index.byId.get('base:burn')?.name).toBe('Burn')
        expect(index.byId.get('ce:effect-1')?.html).toBe(customEffectHtml(cradle))
        expect(index.byId.get('ce:effect-1:coin_3')?.html).toBe(customCoinEffectHtml(cradle, toKeywordKey(cradle.name), 3))
        expect(index.idByKeyword.get('crimson_cradle')).toBe('ce:effect-1')
        expect(index.idByKeyword.get('coin_3_crimson_cradle')).toBe('ce:effect-1:coin_3')
        expect(index.idByKeyword.get('burn')).toBe('base:burn')
    })

    it('keeps a nameless custom effect findable by id but not by keyword', () => {
        const nameless = buildStatusEffectIndex([{ ...cradle, name: ' ' }])
        expect(nameless.byId.has('ce:effect-1')).toBe(true)
        expect(nameless.idByKeyword.has('')).toBe(false)
    })
})

describe('renderStatusEffects', () => {
    const saved = `<p>${statusEffectIdSpan('ce:effect-1', 'Crimson Cradle')}</p>`

    it('fills an id in with the current look of its effect', () => {
        expect(renderStatusEffects(saved, index)).toBe(`<p><span data-status-effect="ce:effect-1">${customEffectHtml(cradle)}</span></p>`)
    })

    it('uses the new name of a renamed effect', () => {
        expect(renderStatusEffects(saved, buildStatusEffectIndex([{ ...cradle, name: 'Scarlet Cradle' }]))).toContain('Scarlet Cradle')
    })

    it.each([
        ['a deleted effect', saved, '<p>[Crimson Cradle]</p>'],
        ['an escaped name', statusEffectIdSpan('ce:gone', 'Tom & "Jerry"'), '[Tom &amp; &quot;Jerry&quot;]'],
        ['an id without a name', '<span data-status-effect="ce:gone"></span>', '[ce:gone]'],
    ])('shows a label for %s', (_, html, expected) => {
        expect(renderStatusEffects(html, buildStatusEffectIndex([]))).toBe(expected)
    })

    it('reads ids written with other quotes, attribute order or whitespace', () => {
        expect(renderStatusEffects("<span data-name='X' data-status-effect='base:burn'> </span>", index)).toContain(baseStatusEffect.burn)
    })

    it('leaves markup without ids unchanged', () => {
        const html = `<p>${legacyChip(customEffectHtml(cradle))} and <span>text</span></p>`
        expect(renderStatusEffects(html, index)).toBe(html)
    })
})

describe('migrateLegacyStatusEffects', () => {
    it('turns old inline status effects into ids, matching the look first and the name second', () => {
        const outdatedBase = legacyChip('<span style="color:gray"><img src="/old.png">Slash DMG Down</span>')
        const skill = createOffenseSkill({ skillEffect: `<p>${legacyChip(customEffectHtml(cradle))} ${legacyChip(customCoinEffectHtml(cradle, 'crimson_cradle', 2))} ${outdatedBase}</p>` })

        const [effect, migrated] = migrateLegacyStatusEffects([cradle, skill])

        expect(effect).toBe(cradle)
        expect(migrated).toEqual({ ...skill, skillEffect: `<p>${statusEffectIdSpan('ce:effect-1', 'Crimson Cradle')} ${statusEffectIdSpan('ce:effect-1:coin_2', 'Crimson Cradle')} ${statusEffectIdSpan('base:slash_dmg_down', 'Slash DMG Down')}</p>` })
    })

    it('keeps custom keywords and unknown status effects inline', () => {
        const skills = [createOffenseSkill({ skillEffect: `<p>${legacyChip('<span style="color:red">My keyword</span>')}</p>` })]
        expect(migrateLegacyStatusEffects(skills)).toBe(skills)
    })
})

describe('findCustomEffectUsages', () => {
    const id = (value: string) => statusEffectIdSpan(value, 'Cradle')
    const slash = createOffenseSkill({ inputId: 'slash', name: 'Slash', skillEffect: `<p>${id('ce:effect-1')} ${id('ce:effect-1:coin_2')}</p>` })
    const passive = createPassiveSkill({ inputId: 'passive', name: '', skillEffect: id('ce:effect-1') })
    const unrelated = createOffenseSkill({ inputId: 'other', skillEffect: `${id('ce:effect-10')} ${id('base:burn')}` })

    it('counts uses per skill and skips the effect itself and unrelated skills', () => {
        expect(findCustomEffectUsages([{ ...cradle, effect: id('ce:effect-1') }, slash, passive, unrelated], 'effect-1')).toEqual([
            { inputId: 'slash', label: 'Slash', count: 2 },
            { inputId: 'passive', label: 'Passive skill', count: 1 },
        ])
    })
})
