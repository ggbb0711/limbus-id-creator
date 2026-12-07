import { SINNER_DEFINITIONS, sinnerIconSrc } from './sinners'

const files = ['Yi_Sang', 'Faust', 'Don_Quixote', 'Ryoshu', 'Meursault', 'Hong_Lu', 'Heathcliff', 'Ishmael', 'Sinclair', 'Rodion', 'Outis', 'Gregor']

describe('SINNER_DEFINITIONS', () => {
    it('lists the twelve sinners in order', () => {
        expect(SINNER_DEFINITIONS.map(sinner => sinner.key)).toEqual(files)
    })

    it('has unique keys and color variables', () => {
        expect(new Set(SINNER_DEFINITIONS.map(sinner => sinner.key)).size).toBe(12)
        expect(new Set(SINNER_DEFINITIONS.map(sinner => sinner.colorVar)).size).toBe(12)
    })
})

describe('sinnerIconSrc', () => {
    it('points at the sinner icon image', () => {
        expect(sinnerIconSrc('Hong_Lu')).toBe('/Images/sinner-icon/Hong_Lu_Icon.webp')
    })
})
