import React, { Dispatch, SetStateAction } from 'react'
import { Provider } from 'react-redux'
import { act, renderHook } from '@testing-library/react'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { egoEditor } from 'features/cardCreator/editors/egoEditor'
import { ActiveTabContext } from 'features/cardCreator/contexts/ActiveTabContext'
import { MoveDirection } from 'features/cardCreator/types/SkillActions'
import { useSkillActions } from './useSkillActions'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'

function setup(activeTab = 0) {
    const store = makeStore()
    let tab = activeTab
    const setActiveTab: Dispatch<SetStateAction<number>> = jest.fn(update => {
        tab = typeof update === 'function' ? update(tab) : update
    })
    const wrapper = ({ children }: { children: React.ReactNode }) =>
        <Provider store={store}>
            <CardEditorContext.Provider value={egoEditor}>
                <ActiveTabContext.Provider value={setActiveTab}>{children}</ActiveTabContext.Provider>
            </CardEditorContext.Provider>
        </Provider>
    const { result } = renderHook(() => useSkillActions(), { wrapper })
    const skills = () => store.getState().egoInfo.value.skillDetails
    const ids = () => skills().map(skill => skill.inputId)
    const openPage = () => egoEditor.selectOpenPage(store.getState())
    const order = () => openPage().skills.filter(skill => !skill.hidden).map(skill => skill.skillId)
    return { result, ids, order, openPage, skills, store, activeTab: () => tab, setActiveTab }
}

describe('useSkillActions', () => {
    describe('moveSkill', () => {
        it('reorders the open page and leaves the skill pool and the open tab alone', () => {
            const { result, ids, order, activeTab } = setup(0)
            const [a, b, c] = ids()
            act(() => result.current.moveSkill(a, c))
            expect(order()).toEqual([b, c, a])
            expect(ids()).toEqual([a, b, c])
            expect(activeTab()).toBe(0)
        })

        it('does nothing for an unknown id', () => {
            const { result, order, setActiveTab } = setup()
            const before = order()
            act(() => result.current.moveSkill(before[0], 'missing'))
            expect(order()).toEqual(before)
            expect(setActiveTab).not.toHaveBeenCalled()
        })
    })

    describe('moveSkillBy', () => {
        it('swaps the skill with the one above or below it on the page', () => {
            const { result, order } = setup()
            const [a, b, c] = order()
            act(() => result.current.moveSkillBy(b, MoveDirection.Up))
            expect(order()).toEqual([b, a, c])
            act(() => result.current.moveSkillBy(b, MoveDirection.Down))
            expect(order()).toEqual([a, b, c])
        })

        it('does nothing past either end', () => {
            const { result, order } = setup()
            const before = order()
            act(() => result.current.moveSkillBy(before[0], MoveDirection.Up))
            act(() => result.current.moveSkillBy(before[2], MoveDirection.Down))
            expect(order()).toEqual(before)
        })

        it('skips skills hidden on the page', () => {
            const { result, order, openPage } = setup()
            const [a, b, c] = order()
            act(() => result.current.setHidden(b, true))
            act(() => result.current.moveSkillBy(a, MoveDirection.Down))
            expect(order()).toEqual([c, a])
            expect(openPage().skills.map(skill => skill.skillId)).toEqual([b, c, a])
        })
    })

    it('moves a skill to a position on the page', () => {
        const { result, order } = setup()
        const [a, b, c] = order()
        act(() => result.current.moveSkillTo(c, 0))
        expect(order()).toEqual([c, a, b])
        act(() => result.current.moveSkillTo(c, 9))
        expect(order()).toEqual([c, a, b])
    })

    describe('deleteSkill', () => {
        it('keeps the open skill open when a skill before it is deleted', () => {
            const { result, ids, activeTab } = setup(2)
            const [a, , c] = ids()
            act(() => result.current.deleteSkill(a))
            expect(ids()).not.toContain(a)
            expect(ids()[activeTab()]).toBe(c)
        })

        it('opens the next skill when the open one is deleted', () => {
            const { result, ids, activeTab } = setup(1)
            const [, b, c] = ids()
            act(() => result.current.deleteSkill(b))
            expect(ids()[activeTab()]).toBe(c)
        })

        it('opens the previous skill when the last open one is deleted', () => {
            const { result, ids, activeTab } = setup(2)
            const [, b, c] = ids()
            act(() => result.current.deleteSkill(c))
            expect(ids()[activeTab()]).toBe(b)
        })

        it('falls back to the stats tab when no skills are left', () => {
            const { result, ids, activeTab } = setup(0)
            for (const id of ids()) act(() => result.current.deleteSkill(id))
            expect(ids()).toEqual([])
            expect(activeTab()).toBe(-1)
        })
    })

    it('changes the type of a skill in place', () => {
        const { result, ids, skills } = setup()
        const [, b] = ids()
        act(() => result.current.changeSkillType(b, 'PassiveSkill'))
        expect(skills()[1].type).toBe('PassiveSkill')
        expect(skills()).toHaveLength(3)
    })

    it('builds menu actions from the skill position on the open page', () => {
        const { result, order, skills } = setup()
        const [a, b, c] = order()
        const first = result.current.actionsFor(a)
        const last = result.current.actionsFor(c)
        expect(first).toMatchObject({ type: skills()[0].type, position: 0, positions: 3, hidden: false, canMoveUp: false, canMoveDown: true, pageName: 'Page 1' })
        expect(last.canMoveDown).toBe(false)
        act(() => first.onMove(MoveDirection.Down))
        expect(order()).toEqual([b, a, c])
    })

    it('marks a hidden skill and can show it again', () => {
        const { result, order } = setup()
        const [a, b, c] = order()
        act(() => result.current.actionsFor(b).onSetHidden(true))
        expect(result.current.actionsFor(b)).toMatchObject({ hidden: true, position: -1, positions: 2, canMoveUp: false, canMoveDown: false })
        act(() => result.current.actionsFor(b).onSetHidden(false))
        expect(order()).toEqual([a, b, c])
    })

    it('names the pages that show a skill in the delete warning', () => {
        const { result, order, store } = setup()
        const [a] = order()
        act(() => { store.dispatch(egoEditor.pageActions.addPage()) })
        expect(result.current.actionsFor(a).getDeleteWarning?.()).toEqual(['Shown on: Page 1, Page 2'])
    })

    it('warns before deleting a custom effect that other skills still use', () => {
        const { result, store } = setup()
        act(() => {
            store.dispatch(egoEditor.skillActions.addSkill(createCustomEffect({ inputId: 'cradle', name: 'Cradle' })))
            store.dispatch(egoEditor.skillActions.addSkill(createOffenseSkill({ inputId: 'slash', name: 'Slash', skillEffect: '<span data-status-effect="ce:cradle" data-name="Cradle"></span>' })))
        })
        expect(result.current.actionsFor('cradle').getDeleteWarning?.().join(' ')).toContain('Slash')
        expect(result.current.actionsFor('slash').getDeleteWarning?.()).toEqual(['Shown on: Page 1'])
    })
})
