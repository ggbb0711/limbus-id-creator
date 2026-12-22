import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { filesize } from 'filesize'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { CardEditorDefinition } from 'features/cardCreator/editors/CardEditorDefinition'
import { egoEditor } from 'features/cardCreator/editors/egoEditor'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import InfoStatPage from './InfoStatPage'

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
                <InfoStatPage/>
            </CardEditorContext.Provider>
        </Provider>
    )
    return store
}

describe('InfoStatPage', () => {
    it.each([idEditor, egoEditor])('shows the shared general fields for %s.type', (editor) => {
        renderPage(editor)
        expect(screen.getByRole('button', { name: editor.generalSectionTitle })).toBeInTheDocument()
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument()
        expect(screen.getByLabelText(/^Name/)).toBeInTheDocument()
        expect(screen.getByText(`Upload sinner icon (<= ${filesize(editor.uploadLimits.sinnerIcon)})`)).toBeInTheDocument()
        expect(screen.getByText(`Upload splash art (<= ${filesize(editor.uploadLimits.splashArt)})`)).toBeInTheDocument()
    })

    it('adds the identity fields for the id editor', () => {
        renderPage(idEditor)
        expect(screen.getByText('Pick the sinner rarity:')).toBeInTheDocument()
        expect(screen.getByLabelText(/Traits/)).toBeInTheDocument()
        expect(screen.getByLabelText(/Health/)).toBeInTheDocument()
        expect(screen.queryByRole('combobox', { name: 'Ego level' })).not.toBeInTheDocument()
    })

    it('adds the E.G.O fields for the ego editor', () => {
        renderPage(egoEditor)
        expect(screen.getByRole('combobox', { name: 'Ego level' })).toBeInTheDocument()
        expect(screen.getByLabelText(/Sanity cost/)).toBeInTheDocument()
        expect(screen.queryByText('Pick the sinner rarity:')).not.toBeInTheDocument()
        expect(screen.queryByLabelText(/Health/)).not.toBeInTheDocument()
    })

    it.each([idEditor, egoEditor])('writes the title to the right card for %s.type', (editor) => {
        const store = renderPage(editor)
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Blade Lineage' } })
        expect(editor.selectInfo(store.getState()).title).toBe('Blade Lineage')
        const other = editor === idEditor ? egoEditor : idEditor
        expect(other.selectInfo(store.getState()).title).toBe('')
    })

    it.each([idEditor, egoEditor])('writes typed splash art values to the open page for %s.type', (editor) => {
        const store = renderPage(editor, 'data:image/webp;base64,AAAA')
        fireEvent.change(screen.getByRole('textbox', { name: 'Splash art scale' }), { target: { value: '2' } })
        fireEvent.change(screen.getByRole('textbox', { name: 'Splash art Y' }), { target: { value: '-35' } })
        expect(editor.selectOpenPage(store.getState())).toMatchObject({ splashArtScale: 2, splashArtTranslation: { x: 0, y: -35 } })
    })

    it('has no splash placement without a splash art', () => {
        renderPage(idEditor)
        expect(screen.queryByRole('textbox', { name: 'Splash art scale' })).not.toBeInTheDocument()
    })

    it('places the splash art on the open page only', () => {
        const store = renderPage(idEditor, 'data:image/webp;base64,AAAA')
        act(() => { store.dispatch(idEditor.pageActions.addPage()) })
        fireEvent.change(screen.getByRole('textbox', { name: 'Splash art scale' }), { target: { value: '2' } })
        const [first, second] = idEditor.selectInfo(store.getState()).pages
        expect([first.splashArtScale, second.splashArtScale]).toEqual([1, 2])
    })
})
