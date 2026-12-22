import { render, screen } from '@testing-library/react'
import OffenseSinnerSkill from '../offenseSinnerSkill/OffenseSinnerSkill'
import DefenseSinnerSkill from '../defenseSinnerSkill/DefenseSinnerSkill'
import CoinRow from './CoinRow'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createDefenseSkill } from 'features/cardCreator/types/skills/defenseSkill/IDefenseSkill'
import { MAX_DRAWN_COINS } from 'features/cardCreator/utils/card/getCoinEffect'
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import CustomSinnerEffect from '../customSinnerEffect/CustomSinnerEffect'
import PassiveSinnerSkill from '../passiveSinnerSkill/PassiveSinnerSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'

describe('CoinRow', () => {
    it('draws one coin per coinNo', () => {
        render(<CoinRow coinNo={3} skillEffect=""/>)
        expect(screen.getAllByAltText('Coin')).toHaveLength(3)
    })

    it('draws special coins from the effect markup', () => {
        render(<CoinRow coinNo={2} skillEffect={`<span data-custom-coin-effect="coin-effect-2-unbreakable"></span>`}/>)
        expect(screen.getAllByAltText('Coin')).toHaveLength(1)
        expect(screen.getByAltText('Unbreakable coin')).toBeInTheDocument()
    })

    it('draws coins from saved status effect refs', () => {
        const cradle = createCustomEffect({ inputId: 'cradle', name: 'Cradle', customImg: '/cradle.webp', isCoinType: true })
        render(<StatusEffectPopupProvider customEffects={[cradle]}>
            <CoinRow coinNo={2} skillEffect={'<span data-status-effect="base:coin_1_unbreakable" data-name="Unbreakable Coin"></span><span data-status-effect="ce:cradle:coin_2" data-name="Cradle"></span>'}/>
        </StatusEffectPopupProvider>)
        expect(screen.getByAltText('Unbreakable coin')).toBeInTheDocument()
        expect(screen.getByAltText('Cradle coin')).toHaveAttribute('src', '/cradle.webp')
    })

    it('collapses to one coin with a count past the limit', () => {
        const { container } = render(<CoinRow coinNo={MAX_DRAWN_COINS + 2} skillEffect=""/>)
        expect(screen.getAllByAltText('Coin')).toHaveLength(1)
        expect(container.textContent).toContain(`x ${MAX_DRAWN_COINS + 2}`)
    })
})

describe('active skill sections', () => {
    it('renders offense stats with an attack icon and the affinity placeholder', () => {
        const { container } = render(<OffenseSinnerSkill offenseSkill={createOffenseSkill({ name: 'Slash it', basePower: 4, coinPow: 2, skillLevel: -1, damageType: 'Pierce', skillAffinity: 'Lust' })}/>)
        expect(screen.getByText('Slash it')).toBeInTheDocument()
        expect(screen.getByAltText('Pierce damage')).toBeInTheDocument()
        expect(screen.getByAltText('Attack level')).toBeInTheDocument()
        expect(screen.getByAltText('Lust affinity')).toHaveAttribute('src', '/Images/sin-affinity/affinity_Lust_big.webp')
        expect(container.querySelector('.placeholder-skill')).toHaveAttribute('alt', '')
        expect(screen.getByText('-1')).toBeInTheDocument()
    })

    it('renders a guard with a defense icon and the optional splash icon', () => {
        const { container } = render(<DefenseSinnerSkill defenseSkill={createDefenseSkill({ defenseType: 'Dodge', showDefenseIcon: true })}/>)
        expect(screen.getAllByAltText('Dodge defense')).toHaveLength(2)
        expect(screen.getByAltText('Defense level')).toBeInTheDocument()
        expect(container.querySelector('.placeholder-skill')).not.toBeInTheDocument()
    })

    it('hides the defense splash icon when turned off', () => {
        const { container } = render(<DefenseSinnerSkill defenseSkill={createDefenseSkill({ defenseType: 'Block', showDefenseIcon: false })}/>)
        expect(container.querySelector('.defense-icon-container')).not.toBeInTheDocument()
    })

    it('omits the affinity header icon for None', () => {
        render(<OffenseSinnerSkill offenseSkill={createOffenseSkill({ skillAffinity: 'None' })}/>)
        expect(screen.queryByAltText('None affinity')).not.toBeInTheDocument()
    })

    it('names an uploaded skill image after the skill and marks the frame decorative', () => {
        const { container } = render(<OffenseSinnerSkill offenseSkill={createOffenseSkill({ name: 'Slash it', skillImage: '/skill.webp', skillAffinity: 'Wrath' })}/>)
        expect(screen.getByAltText('Slash it skill image')).toHaveAttribute('src', '/skill.webp')
        expect(container.querySelector('.sin-frame')).toHaveAttribute('alt', '')
    })

    it('labels a clashable counter defense icon with spaced words', () => {
        render(<DefenseSinnerSkill defenseSkill={createDefenseSkill({ defenseType: 'ClashableCounter', showDefenseIcon: true })}/>)
        expect(screen.getByAltText('Clashable Counter defense')).toBeInTheDocument()
    })
})

describe('short skills', () => {
    it('keeps the image, affinity, coins and title of an active skill and drops the rest', () => {
        const skill = createOffenseSkill({ name: 'Slash', skillAffinity: 'Wrath', coinNo: 2, skillEffect: '<p>Deal damage</p>', atkWeight: 3 })
        const { container } = render(<OffenseSinnerSkill offenseSkill={skill} display="Short"/>)
        expect(screen.getByAltText('Wrath affinity')).toBeInTheDocument()
        expect(screen.getAllByAltText('Coin')).toHaveLength(2)
        expect(screen.getByText('Slash')).toBeInTheDocument()
        expect(container.querySelector('.sin-frame')).toBeInTheDocument()
        expect(screen.queryByText('Deal damage')).not.toBeInTheDocument()
        expect(screen.queryByText('Atk Weight: 3')).not.toBeInTheDocument()
    })

    it('keeps only the name of the other skill types', () => {
        const effect = createCustomEffect({ name: 'Bleed', effect: '<p>Lose HP</p>' })
        render(<CustomSinnerEffect customEffect={effect} display="Short"/>)
        expect(screen.getByText('Bleed')).toBeInTheDocument()
        expect(screen.queryByText('Lose HP')).not.toBeInTheDocument()
    })
})

describe('preview tiles', () => {
    it('shows the label, frame, coin count and title of an active skill', () => {
        const skill = createOffenseSkill({ name: 'Rending Arts', skillLabel: 'Skill 1', coinNo: 2, skillEffect: '<p>Deal damage</p>' })
        const { container } = render(<OffenseSinnerSkill offenseSkill={skill} display="Preview"/>)
        expect(screen.getByText('Skill 1')).toBeInTheDocument()
        expect(screen.getByText('Rending Arts')).toBeInTheDocument()
        expect(screen.getAllByAltText('Coin')).toHaveLength(2)
        expect(container.querySelector('.preview-skill-tile .sin-frame')).toBeInTheDocument()
        expect(screen.queryByText('Deal damage')).not.toBeInTheDocument()
    })

    it('shows the title and label of a passive', () => {
        const passive = createPassiveSkill({ name: 'Demonfire', skillLabel: 'Passive', skillEffect: '<p>Burn</p>' })
        render(<PassiveSinnerSkill passiveSkill={passive} display="Preview"/>)
        expect(screen.getByText('Demonfire')).toBeInTheDocument()
        expect(screen.getByText('Passive')).toBeInTheDocument()
        expect(screen.queryByText('Burn')).not.toBeInTheDocument()
    })
})
