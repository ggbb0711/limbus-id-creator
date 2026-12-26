import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { SaveLocation } from 'features/cardCreator/constants'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { CardEditorDefinition } from 'features/cardCreator/editors/CardEditorDefinition'
import { egoEditor } from 'features/cardCreator/editors/egoEditor'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { serializeCardFile } from 'features/cardCreator/utils/save/cardFile'
import { appConfig } from 'config/env.client'
import { AppStore, makeStore } from 'stores/AppStore'
import { setCredentials } from 'stores/slices/AuthSlice'
import SaveToolbar from './SaveToolbar'

const loggedIn = { id: 'me', userName: 'n', userIcon: '', userEmail: '' }
let mockUser: typeof loggedIn | null = loggedIn
const mockRequestSave = jest.fn()
const mockRequestRename = jest.fn()

jest.mock('hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser, isInitializing: false }) }))
jest.mock('features/cardCreator/contexts/CardDomRefContext', () => ({ useCardDomRef: () => ({ current: document.createElement('div') }) }))
jest.mock('features/cardCreator/utils/save/runCloudSave', () => ({
    requestSave: (args: unknown) => { mockRequestSave(args); return { type: 'test/requestSave' } },
    requestRename: (args: unknown) => { mockRequestRename(args); return { type: 'test/requestRename' } },
    waitForCapture: () => Promise.resolve(),
}))

function makeLoggedInStore(): AppStore {
    const store = makeStore()
    if (mockUser) store.dispatch(setCredentials({ accessToken: 't', user: mockUser }))
    return store
}

function setup({ store = makeLoggedInStore(), editor = idEditor }: { store?: AppStore, editor?: CardEditorDefinition } = {}) {
    const view = render(<Provider store={store}><CardEditorContext.Provider value={editor}><SaveToolbar/></CardEditorContext.Provider></Provider>)
    return { store, ...view }
}

const pressSave = (shiftKey = false) => {
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, shiftKey, bubbles: true, cancelable: true })
    act(() => { window.dispatchEvent(event) })
    return event
}

describe('SaveToolbar', () => {
    beforeEach(() => {
        localStorage.clear()
        mockUser = loggedIn
        mockRequestSave.mockReset()
        mockRequestRename.mockReset()
    })

    it('asks to log in instead of opening Share while logged out', () => {
        mockUser = null
        const { store } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Share' }))
        expect(store.getState().ui.isLoginMenuActive).toBe(true)
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('remembers that it was collapsed', () => {
        const { unmount } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Collapse toolbar' }))
        expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
        unmount()

        setup()
        expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: /Show toolbar/ }))
        expect(screen.getByRole('toolbar')).toBeInTheDocument()
    })

    it.each([
        ['logged in', loggedIn, 'CLOUD'],
        ['logged out', null, 'LOCAL'],
    ])('saves to the default location when %s', (_, user, checked) => {
        mockUser = user
        setup()
        expect(screen.getByRole('radio', { name: checked })).toHaveAttribute('aria-checked', 'true')
    })

    it('remembers the chosen location per creator without changing the card', () => {
        const { store, unmount } = setup()
        const card = idEditor.selectInfo(store.getState())
        fireEvent.click(screen.getByRole('radio', { name: 'LOCAL' }))
        expect(screen.getByRole('radio', { name: 'LOCAL' })).toHaveAttribute('aria-checked', 'true')
        expect(idEditor.selectInfo(store.getState())).toBe(card)
        unmount()

        const again = setup()
        expect(screen.getByRole('radio', { name: 'LOCAL' })).toHaveAttribute('aria-checked', 'true')
        again.unmount()

        setup({ editor: egoEditor })
        expect(screen.getByRole('radio', { name: 'CLOUD' })).toHaveAttribute('aria-checked', 'true')
    })

    it('asks to log in instead of switching to cloud while logged out', () => {
        mockUser = null
        const { store } = setup()
        fireEvent.click(screen.getByRole('radio', { name: 'CLOUD' }))
        expect(store.getState().ui.isLoginMenuActive).toBe(true)
        expect(screen.getByRole('radio', { name: 'LOCAL' })).toHaveAttribute('aria-checked', 'true')
    })

    it('shows the unsaved marker only for an active save that was edited', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.updateBaseField('title', 'Edit')) })
        expect(screen.queryByRole('status')).not.toBeInTheDocument()

        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })
        expect(screen.getByRole('button', { name: 'Rename save' })).toBeInTheDocument()
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
        act(() => { store.dispatch(idEditor.updateBaseField('title', 'Edit')) })
        expect(screen.getByRole('status')).toBeInTheDocument()
    })

    it('overwrites the active cloud save on Ctrl+S without a dialog', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded', saveTime: 'T' })) })

        const event = pressSave()

        expect(event.defaultPrevented).toBe(true)
        expect(mockRequestSave).toHaveBeenCalledWith({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'Loaded', isNew: false })
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it.each([
        ['logged in', loggedIn, SaveLocation.Cloud],
        ['logged out', null, SaveLocation.Local],
    ])('asks for a name on Ctrl+S with no active save when %s', (_, user, location) => {
        mockUser = user
        setup()

        pressSave()
        fireEvent.change(screen.getByLabelText('Enter the name of the save:'), { target: { value: 'Named' } })
        fireEvent.click(screen.getByRole('button', { name: 'Create' }))

        expect(mockRequestSave).toHaveBeenCalledWith(expect.objectContaining({ location, name: 'Named', isNew: true }))
    })

    it('always asks for a new name on Ctrl+Shift+S', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })

        const event = pressSave(true)

        expect(event.defaultPrevented).toBe(true)
        expect(screen.getByLabelText('Enter the name of the save:')).toHaveValue('Loaded (copy)')
        expect(mockRequestSave).not.toHaveBeenCalled()
    })

    it('ignores Ctrl+S while the name dialog is open', () => {
        setup()
        pressSave()
        pressSave()
        expect(screen.getAllByLabelText('Enter the name of the save:')).toHaveLength(1)
        expect(mockRequestSave).not.toHaveBeenCalled()
    })

    it('ignores Ctrl+S while another dialog is open', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })
        const modal = document.createElement('div')
        modal.setAttribute('aria-modal', 'true')
        document.body.appendChild(modal)

        const event = pressSave()
        modal.remove()

        expect(event.defaultPrevented).toBe(true)
        expect(mockRequestSave).not.toHaveBeenCalled()
    })

    it('still saves on Ctrl+S when the only dialog on the page is closed and inert', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })
        const closedSidebar = document.createElement('div')
        closedSidebar.setAttribute('inert', '')
        closedSidebar.innerHTML = '<div role="dialog" aria-modal="true"></div>'
        document.body.appendChild(closedSidebar)

        pressSave()
        closedSidebar.remove()

        expect(mockRequestSave).toHaveBeenCalledTimes(1)
    })

    it('saves from the Save button while its menu arrow is shown', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded', saveTime: 'T' })) })

        fireEvent.click(screen.getByRole('button', { name: 'Save' }))

        expect(mockRequestSave).toHaveBeenCalledWith(expect.objectContaining({ saveId: 's1', isNew: false }))
        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('opens the save menu from the Save button when the arrow is hidden on small screens', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded', saveTime: 'T' })) })
        screen.getByRole('button', { name: 'More save options' }).style.display = 'none'

        fireEvent.click(screen.getByRole('button', { name: 'Save' }))

        expect(mockRequestSave).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('menuitem', { name: /^Save Ctrl\+S/ }))
        expect(mockRequestSave).toHaveBeenCalledWith(expect.objectContaining({ saveId: 's1' }))
    })

    describe('menu position', () => {
        const openFileMenuAt = (left: number, width = 240) => {
            const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left, right: left + width } as DOMRect)
            setup()
            fireEvent.click(screen.getByRole('button', { name: 'Card file' }))
            rect.mockRestore()
            return screen.getByRole('menu')
        }

        it('stays under its button when it fits on screen', () => {
            expect(openFileMenuAt(100).style.transform).toBe('')
        })

        it('moves right just enough to stay on screen past the left edge', () => {
            expect(openFileMenuAt(-50).style.transform).toBe('translateX(58px)')
        })

        it('moves left just enough to stay on screen past the right edge', () => {
            expect(openFileMenuAt(window.innerWidth - 200).style.transform).toBe('translateX(-48px)')
        })
    })

    it('closes an open menu when something else is clicked, and keeps it open for clicks inside it', () => {
        setup()
        fireEvent.click(screen.getByRole('button', { name: 'Card file' }))
        fireEvent.mouseDown(screen.getByRole('menuitem', { name: /Export card/ }))
        expect(screen.getByRole('menu')).toBeInTheDocument()

        fireEvent.mouseDown(screen.getByRole('button', { name: 'Settings' }))

        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('switches to the other menu when a different menu button is pressed', () => {
        setup()
        fireEvent.click(screen.getByRole('button', { name: 'Card file' }))

        const saveOptions = screen.getByRole('button', { name: 'More save options' })
        fireEvent.mouseDown(saveOptions)
        fireEvent.click(saveOptions)

        expect(screen.getAllByRole('menu')).toHaveLength(1)
        expect(screen.getByRole('menuitem', { name: /Save as new/ })).toBeInTheDocument()
    })

    it('renames the active save inline', () => {
        const { store } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })
        fireEvent.click(screen.getByRole('button', { name: 'Rename save' }))
        const input = screen.getByLabelText('Save name')
        fireEvent.change(input, { target: { value: 'New name' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        expect(mockRequestRename).toHaveBeenCalledWith({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'New name' })
    })

    describe('importing a card file', () => {
        const importedCard = { ...createIdInfo(), name: 'Imported' }

        function pickFile(text: string, size = text.length) {
            const read = jest.fn(() => Promise.resolve(text))
            const file = Object.assign(new File([text], 'card.id.json'), { text: read })
            Object.defineProperty(file, 'size', { value: size })
            fireEvent.change(screen.getByLabelText('Import card file'), { target: { files: [file] } })
            return read
        }

        function setupWithActiveSave() {
            const view = setup()
            act(() => { view.store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'Loaded' })) })
            return view
        }

        const alerts = (store: AppStore) => store.getState().alert.value.map(alert => alert.status)

        it('replaces the card and clears the active save after confirming', async () => {
            const { store } = setupWithActiveSave()
            pickFile(serializeCardFile(importedCard, 'id'))
            fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }))

            expect(idEditor.selectInfo(store.getState())).toMatchObject({ name: 'Imported' })
            expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toBeNull()
            expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Local)).toBeNull()
        })

        it('keeps the card when the import is cancelled', async () => {
            const { store } = setupWithActiveSave()
            const card = idEditor.selectInfo(store.getState())
            pickFile(serializeCardFile(importedCard, 'id'))
            fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))

            expect(idEditor.selectInfo(store.getState())).toBe(card)
            expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toMatchObject({ id: 's1' })
        })

        it.each([
            ['not JSON', 'not json'],
            ['for another card type', serializeCardFile(importedCard, 'ego')],
        ])('shows a failure and keeps the card for a file %s', async (_, text) => {
            const { store } = setup()
            const card = idEditor.selectInfo(store.getState())
            pickFile(text)

            await waitFor(() => expect(alerts(store)).toEqual(['Failure']))
            expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
            expect(idEditor.selectInfo(store.getState())).toBe(card)
        })

        it('rejects a file over the size limit without reading it', async () => {
            const { store } = setup()
            const read = pickFile(serializeCardFile(importedCard, 'id'), appConfig.limits.card.importMaxBytes + 1)

            await waitFor(() => expect(alerts(store)).toEqual(['Failure']))
            expect(read).not.toHaveBeenCalled()
        })
    })
})

describe('download pages', () => {
    function renderWith(props: React.ComponentProps<typeof SaveToolbar>) {
        render(<Provider store={makeLoggedInStore()}><CardEditorContext.Provider value={idEditor}><SaveToolbar {...props}/></CardEditorContext.Provider></Provider>)
    }

    it('offers this page or all pages only when the card has more than one page', () => {
        const renderPage = jest.fn()
        renderWith({ downloads: { pages: [{ id: 'a', name: 'Page 1' }], renderPage } })
        fireEvent.click(screen.getByRole('button', { name: 'Download' }))
        expect(screen.queryByRole('menuitem', { name: /All pages/ })).not.toBeInTheDocument()
    })
})
