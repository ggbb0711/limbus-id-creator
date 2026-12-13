import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { StatusEffectIdType, customCoinIdAt, findCustomEffectUsages, parseStatusEffectId, statusEffectIdSpan } from './statusEffectIds'

describe('parseStatusEffectId', () => {
    it.each([
        ['base:slash_dmg_down', { type: StatusEffectIdType.Base, key: 'slash_dmg_down' }],
        ['ce:effect-1', { type: StatusEffectIdType.Custom, key: 'effect-1' }],
        ['ce:effect-1:coin_4', { type: StatusEffectIdType.Custom, key: 'effect-1', coinNo: 4 }],
        ['base:le_noir:_worsted_overcoat', { type: StatusEffectIdType.Base, key: 'le_noir:_worsted_overcoat' }],
        ['base:armure_éveillée', { type: StatusEffectIdType.Base, key: 'armure_éveillée' }],
        ["base:the_knight's_loyal_protection", { type: StatusEffectIdType.Base, key: "the_knight's_loyal_protection" }],
        ['base:assist_[援]', { type: StatusEffectIdType.Base, key: 'assist_[援]' }],
    ])('parses %s', (id, expected) => {
        expect(parseStatusEffectId(id)).toEqual(expected)
    })

    it.each(['', 'burn', '<span>Bleed</span>', 'kw:1', 'ce:', 'base:burn:coin_2', 'ce:a"b', 'base:a"b', 'base:a b'])('rejects %p', value => {
        expect(parseStatusEffectId(value)).toBeNull()
    })
})

describe('customCoinIdAt', () => {
    it('finds the custom coin effect id for a coin number only', () => {
        const html = `${statusEffectIdSpan('ce:effect-1:coin_2', 'Cradle')} ${statusEffectIdSpan('base:coin_3_unbreakable', 'Unbreakable')}`
        expect(customCoinIdAt(html, 2)).toBe('ce:effect-1:coin_2')
        expect(customCoinIdAt(html, 3)).toBeNull()
    })
})

describe('findCustomEffectUsages', () => {
    const id = (value: string) => statusEffectIdSpan(value, 'Cradle')
    const cradle = createCustomEffect({ inputId: 'effect-1', name: 'Cradle', effect: id('ce:effect-1') })
    const slash = createOffenseSkill({ inputId: 'slash', name: 'Slash', skillEffect: `<p>${id('ce:effect-1')} ${id('ce:effect-1:coin_2')}</p>` })
    const passive = createPassiveSkill({ inputId: 'passive', name: '', skillEffect: id('ce:effect-1') })
    const unrelated = createOffenseSkill({ inputId: 'other', skillEffect: `${id('ce:effect-10')} ${id('base:burn')}` })

    it('counts uses per skill and skips the effect itself and unrelated skills', () => {
        expect(findCustomEffectUsages([cradle, slash, passive, unrelated], 'effect-1')).toEqual([
            { inputId: 'slash', label: 'Slash', count: 2 },
            { inputId: 'passive', label: 'Passive skill', count: 1 },
        ])
    })
})
