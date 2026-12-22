import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import SkillGrid, { matchesSearch } from './SkillGrid'

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

const skills = [
    createOffenseSkill({ inputId: A, name: 'Slash Down' }),
    createPassiveSkill({ inputId: B, name: 'Slashing Blade' }),
    createCustomEffect({ inputId: C, name: 'Bleed' }),
]

function setup() {
    const store = makeStore()
    store.dispatch(idEditor.load(createIdInfo({ skillDetails: skills })))
    const onSelect = jest.fn()
    render(<Provider store={store}>
        <CardEditorContext.Provider value={idEditor}>
            <SkillGrid selectedIndex={-1} onSelect={onSelect}/>
        </CardEditorContext.Provider>
    </Provider>)
    const openPage = () => idEditor.selectOpenPage(store.getState())
    const pool = () => idEditor.selectInfo(store.getState()).skillDetails
    return { store, onSelect, openPage, pool }
}

describe('matchesSearch', () => {
    it('matches the plain name, ignoring case, markup and spaces around the query', () => {
        expect(matchesSearch(createOffenseSkill({ name: '<b>Slash</b> Down' }), '  slash ')).toBe(true)
        expect(matchesSearch(createOffenseSkill({ name: 'Pierce' }), 'slash')).toBe(false)
    })
})

describe('SkillGrid', () => {
    it('groups skills by type', () => {
        setup()
        expect(within(screen.getByRole('region', { name: 'Offensive skill' })).getByText('Slash Down')).toBeInTheDocument()
        expect(within(screen.getByRole('region', { name: 'Passive skill' })).getByText('Slashing Blade')).toBeInTheDocument()
    })

    it('searches names across every type and finds skills hidden on the page', () => {
        setup()
        fireEvent.click(screen.getByRole('button', { name: 'Hide Slashing Blade on Page 1' }))
        fireEvent.change(screen.getByRole('searchbox', { name: /Search skills/ }), { target: { value: 'slash' } })
        expect(screen.getByText('Slash Down')).toBeInTheDocument()
        expect(screen.getByText('Slashing Blade')).toBeInTheDocument()
        expect(screen.queryByText('Bleed')).not.toBeInTheDocument()
        fireEvent.change(screen.getByRole('searchbox', { name: /Search skills/ }), { target: { value: 'zzz' } })
        expect(screen.getByText('No skill is named "zzz".')).toBeInTheDocument()
    })

    it('hides and shows a skill on the open page only', () => {
        const { openPage } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Hide Slash Down on Page 1' }))
        expect(openPage().skills.find(skill => skill.skillId === A)?.hidden).toBe(true)
        fireEvent.click(screen.getByRole('button', { name: 'Show Slash Down on Page 1' }))
        expect(openPage().skills.find(skill => skill.skillId === A)?.hidden).toBe(false)
    })

    it('opens a skill by its index in the pool', () => {
        const { onSelect } = setup()
        fireEvent.click(screen.getByText('Bleed'))
        expect(onSelect).toHaveBeenCalledWith(2)
    })

    it('deletes a skill after a confirmation naming the pages that show it', async () => {
        const { pool } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Bleed' }))
        expect(screen.getByText('Shown on: Page 1')).toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(pool()).toHaveLength(3)
        fireEvent.click(screen.getByRole('button', { name: 'Delete Bleed' }))
        await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
        expect(pool().map(skill => skill.inputId)).toEqual([A, B])
    })

    it('adds a skill from the add menu and opens it', async () => {
        const { pool, onSelect } = setup()
        await userEvent.click(screen.getByRole('button', { name: 'Add skill' }))
        await userEvent.click(screen.getByRole('menuitem', { name: /Add defense skill/ }))
        expect(pool()).toHaveLength(4)
        expect(pool()[3].type).toBe('DefenseSkill')
        expect(onSelect).toHaveBeenCalledWith(3)
    })
})
