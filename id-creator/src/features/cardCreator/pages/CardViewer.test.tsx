import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createPage } from 'features/cardCreator/types/ICardPage'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { makeStore } from 'stores/AppStore'
import CardViewer from './CardViewer'

jest.mock('react-dnd', () => {
    const connect = (node: unknown) => node
    return {
        DndProvider: ({ children }: { children: React.ReactNode }) => children,
        useDrag: () => [{ isDragging: false }, connect],
        useDrop: () => [{ isOver: false }, connect],
        useDragLayer: () => ({ isDragging: false, item: null, currentOffset: null }),
    }
})
jest.mock('react-dnd-touch-backend', () => ({ TouchBackend: {} }))

beforeAll(() => {
    Object.defineProperty(window, 'ResizeObserver', { writable: true, value: class { observe() {} unobserve() {} disconnect() {} } })
})

const harpoon = createOffenseSkill({ name: 'Harpoon', skillEffect: 'Inflict Sinking' })
const deepDive = createOffenseSkill({ name: 'Deep Dive' })
const sharedCard = () => createIdInfo({
    name: 'Ishmael',
    skillDetails: [harpoon, deepDive],
    pages: [
        createPage([harpoon.inputId, deepDive.inputId], { id: 'p1', name: 'Page 1' }),
        { ...createPage([harpoon.inputId, deepDive.inputId], { id: 'p2', name: 'Page 2' }), skills: [{ skillId: harpoon.inputId, hidden: false, shortened: false }, { skillId: deepDive.inputId, hidden: true, shortened: false }] },
    ],
})

function setup() {
    const appStore = makeStore()
    const view = render(<Provider store={appStore}><CardViewer type="id" saveInfo={sharedCard()}/></Provider>)
    return { appStore, ...view }
}

const skillsTab = () => fireEvent.click(screen.getByRole('tab', { name: 'Skills' }))
const listedSkills = () => Array.from(screen.getByRole('tabpanel').querySelectorAll('.skill-grid-select'), button => button.textContent)

describe('CardViewer', () => {
    beforeEach(() => localStorage.clear())

    it('shows the shared card without touching the card being edited', () => {
        const { appStore } = setup()
        const before = idEditor.selectInfo(appStore.getState())

        expect(screen.getAllByText('Ishmael').length).toBeGreaterThan(0)
        expect(idEditor.selectInfo(appStore.getState())).toBe(before)
        expect(idEditor.selectInfo(appStore.getState()).name).not.toBe('Ishmael')
    })

    it('shows the general and stat inputs locked, without the styling ones', () => {
        setup()
        const panel = screen.getByRole('tabpanel')

        expect(within(panel).getByLabelText(/Name/)).toHaveValue('Ishmael')
        within(panel).getAllByRole('textbox').forEach(input => expect(input).toBeDisabled())
        within(panel).getAllByRole('spinbutton').forEach(input => expect(input).toBeDisabled())
        expect(within(panel).queryByText(/Upload|Pick a color|Drag and zoom/)).not.toBeInTheDocument()
        expect(screen.queryByRole('tab', { name: /Page Config/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /Reset|Add page|Add trait/ })).not.toBeInTheDocument()
    })

    it('keeps the skill search usable but hides adding, hiding and deleting', () => {
        setup()
        skillsTab()

        expect(screen.getByRole('searchbox')).toBeEnabled()
        expect(screen.queryByRole('button', { name: /Add skill|Delete|Hide|Show/ })).not.toBeInTheDocument()
    })

    it('lists only the skills shown on the open page, and searches them', () => {
        setup()
        skillsTab()
        expect(listedSkills()).toEqual(['Harpoon', 'Deep Dive'])

        fireEvent.click(screen.getByRole('tab', { name: 'Page 2' }))
        expect(listedSkills()).toEqual(['Harpoon'])

        fireEvent.click(screen.getByRole('tab', { name: 'Page 1' }))
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'deep' } })
        expect(listedSkills()).toEqual(['Deep Dive'])
    })

    it('opens a skill clicked on the card', () => {
        const { container } = setup()
        const onCard = container.querySelectorAll('.Card .skill-context-trigger')
        expect(onCard).toHaveLength(2)

        fireEvent.click(onCard[1])

        const panel = screen.getByRole('complementary', { name: 'Selected skill' })
        expect(within(panel).getByLabelText('Skill name:')).toHaveValue('Deep Dive')
    })

    it('opens a skill from the skills list with its inputs locked and no styling or visibility options', () => {
        setup()
        skillsTab()
        fireEvent.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Harpoon' }))

        const panel = screen.getByRole('complementary', { name: 'Selected skill' })
        expect(within(panel).getByLabelText('Skill name:')).toHaveValue('Harpoon')
        panel.querySelectorAll('input').forEach(input => expect(input).toBeDisabled())
        expect(panel.querySelector('[contenteditable="true"]')).toBeNull()
        expect(within(panel).queryByText(/Skill frame|Skill image|Visibility|Show on/)).not.toBeInTheDocument()
        expect(within(panel).queryByRole('button', { name: /actions|options/i })).not.toBeInTheDocument()
    })

    it('ignores clicks on the sin affinity, damage type and sinner icon pickers', () => {
        const { container } = setup()
        const activeIcon = () => container.querySelector('.editor-panel-left img.active')?.getAttribute('alt')
        const iconBefore = activeIcon()
        fireEvent.click(screen.getAllByRole('img', { name: /Ishmael|Faust|Don Quixote/ }).find(img => img.getAttribute('alt') !== iconBefore)!)
        expect(activeIcon()).toBe(iconBefore)

        fireEvent.click(container.querySelectorAll('.Card .skill-context-trigger')[0])
        const panel = screen.getByRole('complementary', { name: 'Selected skill' })
        fireEvent.click(within(panel).getByRole('img', { name: 'Lust' }))
        fireEvent.click(within(panel).getByRole('img', { name: 'Blunt damage' }))

        expect(within(panel).getByRole('img', { name: 'Lust' })).not.toHaveClass('active')
        expect(within(panel).getByRole('img', { name: 'Blunt damage' })).not.toHaveClass('active')
        expect(within(panel).getByRole('img', { name: 'Wrath' })).toHaveClass('active')
    })
})
