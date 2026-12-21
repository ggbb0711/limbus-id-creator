import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { baseStatusEffect } from './BaseStatusEffect'
import { customCoinEffectHtml, customEffectHtml, replaceKeywordsAsNodes, toKeywordKey } from './keywords'
import { baseStatusEffectId, statusEffectIdSpan } from './statusEffectIds'
import { buildStatusEffectIndex, renderStatusEffects } from './statusEffectIndex'

const cradle = createCustomEffect({ inputId: 'effect-1', name: 'Crimson Cradle', customImg: '/cradle.webp', effectColor: '#9F6A3A', isCoinType: true, effect: '<p>Heal</p>' })
const index = buildStatusEffectIndex([cradle])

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

    it('fills ids in inside custom effect descriptions', () => {
        const linked = createCustomEffect({ inputId: 'linked', name: 'Linked', effect: statusEffectIdSpan('base:burn', 'Burn') })
        expect(buildStatusEffectIndex([linked]).byId.get('ce:linked')?.info?.description).toContain(baseStatusEffect.burn)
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
        ['a name with raw angle brackets', '<span data-status-effect="ce:gone" data-name="<b>x</b>"></span>', '[&lt;b&gt;x&lt;/b&gt;]'],
        ['an id without a name', '<span data-status-effect="ce:gone"></span>', '[ce:gone]'],
    ])('shows a label for %s', (_, html, expected) => {
        expect(renderStatusEffects(html, buildStatusEffectIndex([]))).toBe(expected)
    })

    it.each(['le_noir:_worsted_overcoat', 'the_living_&_the_departed'])('fills in the base effect %s whose key has special characters', key => {
        expect(renderStatusEffects(statusEffectIdSpan(baseStatusEffectId(key), key), index)).toContain(baseStatusEffect[key])
    })

    it('reads ids written with other quotes, attribute order or whitespace', () => {
        expect(renderStatusEffects("<span data-name='X' data-status-effect='base:burn'> </span>", index)).toContain(baseStatusEffect.burn)
    })

    it('leaves markup without ids unchanged', () => {
        const html = `<p>${replaceKeywordsAsNodes('[key]', { key: customEffectHtml(cradle) })} and <span>text</span></p>`
        expect(renderStatusEffects(html, index)).toBe(html)
    })
})
