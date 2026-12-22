import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { CardEditorDefinition } from 'features/cardCreator/editors/CardEditorDefinition'
import { egoEditor } from 'features/cardCreator/editors/egoEditor'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import PageConfigPage from './PageConfigPage'

beforeAll(() => {
    Object.defineProperty(window, 'ResizeObserver', { writable: true, value: class { observe() {} unobserve() {} disconnect() {} } })
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function renderPage(editor: CardEditorDefinition, splashArt = '') {
    const store = makeStore()
    store.dispatch(editor.updateBaseField('splashArt', splashArt))
    render(
        <Provider store={store}>
            <CardEditorContext.Provider value={editor}>
                <PageConfigPage/>
            </CardEditorContext.Provider>
        </Provider>
    )
    return store
}

describe('PageConfigPage', () => {
    it('sets the splash art mode of the open page only', () => {
        const store = renderPage(idEditor)
        act(() => { store.dispatch(idEditor.pageActions.addPage()) })
        fireEvent.click(screen.getByRole('radio', { name: 'Background' }))
        expect(idEditor.selectInfo(store.getState()).pages.map(page => page.splashArtMode)).toEqual(['Beside', 'Background'])
    })

    it('offers the stat options of each card type', () => {
        renderPage(idEditor)
        fireEvent.click(screen.getByRole('checkbox', { name: 'Hide stats' }))
        expect(screen.queryByRole('checkbox', { name: 'Hide sin cost' })).not.toBeInTheDocument()
    })

    it.each([
        ['Hide sin cost', 'hideSinCost'],
        ['Hide sin resistance', 'hideSinResistance'],
    ] as const)('toggles %s for an ego', (label, setting) => {
        const store = renderPage(egoEditor)
        fireEvent.click(screen.getByRole('checkbox', { name: label }))
        expect(egoEditor.selectOpenPage(store.getState())[setting]).toBe(true)
    })

    it('shortens every skill of the open page and shows them in full again', () => {
        const store = renderPage(idEditor)
        act(() => { store.dispatch(idEditor.pageActions.addPage()) })
        fireEvent.click(screen.getByRole('button', { name: 'Shorten all skills' }))
        const [first, second] = idEditor.selectInfo(store.getState()).pages
        expect(first.skills.some(skill => skill.shortened)).toBe(false)
        expect(second.skills.every(skill => skill.shortened)).toBe(true)
        fireEvent.click(screen.getByRole('button', { name: 'Show all in full' }))
        expect(idEditor.selectOpenPage(store.getState()).skills.some(skill => skill.shortened)).toBe(false)
    })

    it('turns the open page into a preview page', () => {
        const store = renderPage(idEditor)
        act(() => { store.dispatch(idEditor.pageActions.addPage()) })
        fireEvent.click(screen.getByRole('checkbox', { name: /Preview page/ }))
        expect(idEditor.selectInfo(store.getState()).pages.map(page => page.isPreview)).toEqual([false, true])
    })
})
