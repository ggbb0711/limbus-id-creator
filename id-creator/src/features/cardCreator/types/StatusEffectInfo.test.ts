import { fromCustomEffect } from './StatusEffectInfo'
import { createCustomEffect } from './skills/customEffect/ICustomEffect'

describe('fromCustomEffect', () => {
    it('maps the custom effect fields', () => {
        const effect = createCustomEffect({ name: 'Fanatic Rage', customImg: 'icon.webp', effectColor: '#ff0000', effect: '<p>Gain power</p>' })

        expect(fromCustomEffect(effect)).toEqual({
            key: 'fanatic_rage',
            name: 'Fanatic Rage',
            image: 'icon.webp',
            color: '#ff0000',
            description: '<p>Gain power</p>',
        })
    })
})
