import { fireEvent, render, screen } from '@testing-library/react'
import { SkillActionsProps } from 'features/cardCreator/types/SkillActions'
import SkillPageShell from './SkillPageShell'

jest.mock('features/cardCreator/components/skillActionsMenu/SkillActionsMenu', () => ({
    __esModule: true,
    SkillActionsDropdown: ({ type, canMoveUp }: SkillActionsProps) => <p>actions:{type}:{String(canMoveUp)}</p>,
}))

function setup() {
    const actions: SkillActionsProps = {
        type: 'DefenseSkill',
        pageName: 'Page 1',
        shownOn: [{ id: 'p1', name: 'Page 1' }],
        onOpenPage: jest.fn(),
        shortened: false,
        onSetShortened: jest.fn(),
        hidden: false,
        onSetHidden: jest.fn(),
        position: 1,
        positions: 3,
        onMoveTo: jest.fn(),
        canMoveUp: false,
        canMoveDown: true,
        onChangeType: jest.fn(),
        onMove: jest.fn(),
        onDelete: jest.fn(),
    }
    const { container } = render(
        <SkillPageShell className="extra" actions={actions}>
            <p>child field</p>
        </SkillPageShell>
    )
    return { container, actions }
}

describe('SkillPageShell', () => {
    it('renders its children inside the page', () => {
        const { container } = setup()
        expect(screen.getByText('child field')).toBeInTheDocument()
        expect(container.firstChild).toHaveClass('input-page', 'extra')
    })

    it('shows the skill type label from the registry', () => {
        setup()
        expect(screen.getByRole('heading', { name: 'Defense skill' })).toBeInTheDocument()
    })

    it('puts the skill actions menu in the header', () => {
        const { container } = setup()
        expect(container.querySelector('.input-page-icon-container')).toHaveTextContent('actions:DefenseSkill:false')
    })

    it('no longer has a delete button at the bottom', () => {
        setup()
        expect(screen.queryByText(/Delete the skill/)).not.toBeInTheDocument()
    })

    it('shortens the skill on the open page', () => {
        const { actions } = setup()
        fireEvent.click(screen.getByRole('checkbox', { name: 'Shorten on Page 1' }))
        expect(actions.onSetShortened).toHaveBeenCalledWith(true)
    })

    it('opens a page the skill is seen on', () => {
        const { actions } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Page 1' }))
        expect(actions.onOpenPage).toHaveBeenCalledWith('p1')
    })

    it('shows and hides the skill on the open page', () => {
        const { actions } = setup()
        fireEvent.click(screen.getByRole('checkbox', { name: 'Show on Page 1' }))
        expect(actions.onSetHidden).toHaveBeenCalledWith(true)
    })
})
