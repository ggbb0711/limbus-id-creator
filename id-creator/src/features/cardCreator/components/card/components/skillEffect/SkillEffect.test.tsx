import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import SkillEffect from './SkillEffect'
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { customEffectHtml } from 'features/cardCreator/utils/keywords/keywords'

const fanatic = createCustomEffect({ name: 'Fanatic', effect: '<p>Skill Final Power +X</p>' })
const effectHtml = `<p>Plain text <span data-status-effect="x">${customEffectHtml(fanatic)}</span></p>`

function renderInParent(onParentClick: jest.Mock) {
    return render(<StatusEffectPopupProvider customEffects={[fanatic]}>
        <div onClick={onParentClick}><SkillEffect effect={effectHtml}/></div>
    </StatusEffectPopupProvider>)
}

describe('SkillEffect', () => {
    it('renders effect markup without scripts or handlers', () => {
        const { container } = render(<SkillEffect effect={'<p>Deal <b>10</b><script>alert(1)</script><img src=x onerror="alert(1)"></p>'}/>)
        expect(container.querySelector('script')).toBeNull()
        expect(container.querySelector('[onerror]')).toBeNull()
        expect(container.querySelector('b')?.textContent).toBe('10')
    })

    it('opens the popup for a custom effect without bubbling to the parent', () => {
        const onParentClick = jest.fn()
        const { container } = renderInParent(onParentClick)

        fireEvent.click(container.querySelector('[data-status-effect] span')!)

        expect(screen.getByRole('dialog', { name: 'Fanatic' })).toHaveTextContent('Skill Final Power +X')
        expect(onParentClick).not.toHaveBeenCalled()
    })

    it('lets clicks on plain text bubble without opening the popup', () => {
        const onParentClick = jest.fn()
        renderInParent(onParentClick)

        fireEvent.click(screen.getByText(/Plain text/))

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(onParentClick).toHaveBeenCalledTimes(1)
    })

    it('renders a saved ref with the current look of its custom effect', () => {
        const effect = createCustomEffect({ inputId: 'cradle', name: 'Crimson Cradle', customImg: '/cradle.webp' })
        const { container } = render(<StatusEffectPopupProvider customEffects={[effect]}>
            <SkillEffect effect={'<p><span data-status-effect="ce:cradle" data-name="Old"></span></p>'}/>
        </StatusEffectPopupProvider>)

        expect(screen.getByText('Crimson Cradle').querySelector('img')).toHaveAttribute('src', '/cradle.webp')
        expect(container).toHaveTextContent('Crimson Cradle')
    })

    it('renders base status effect refs without a provider', () => {
        const { container } = render(<SkillEffect effect={'<p><span data-status-effect="base:slash_dmg_down" data-name="Slash DMG Down"></span></p>'}/>)

        expect(container).toHaveTextContent('Slash DMG Down')
    })
})
