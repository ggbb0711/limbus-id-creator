import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { SaveLocation } from 'features/cardCreator/constants'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { hashCard } from 'features/cardCreator/utils/save/hashCard'
import { AppStore, makeStore } from 'stores/AppStore'
import { setCredentials } from 'stores/slices/AuthSlice'
import ShareDialog from './ShareDialog'

const mockPush = jest.fn()
const mockEnsure = jest.fn()
const mockShare = jest.fn()
const mockUnshare = jest.fn()
const mockCopy = jest.fn()
let mockSummary: unknown = null

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('utils/copyToClipboard', () => ({ copyToClipboard: (text: string) => mockCopy(text) }))
jest.mock('utils/reportError', () => ({ reportError: jest.fn() }))
jest.mock('features/cardCreator/utils/save/runCloudSave', () => ({
    ensureCloudSave: () => () => mockEnsure(),
}))
jest.mock('features/cardCreator/api/SaveInfoApi', () => ({
    useGetSaveSummaryQuery: (args: unknown, { skip }: { skip: boolean }) => ({ data: skip ? undefined : mockSummary }),
    useShareSaveMutation: () => [(body: unknown) => ({ unwrap: () => mockShare(body) })],
    useUnshareSaveMutation: () => [(body: unknown) => ({ unwrap: () => mockUnshare(body) })],
}))

const LINK = /\/share\/lcd-ishmael-k3x9p2wq0z$/
const shared = (shareCode: string | null = 'k3x9p2wq0z') => ({ id: 's1', name: 'LCD Ishmael', shareCode, shareSlug: shareCode ? 'lcd-ishmael' : null })

function setup({ unsaved = false } = {}) {
    const store: AppStore = makeStore()
    store.dispatch(setCredentials({ accessToken: 't', user: { id: 'me', userName: 'n', userIcon: '', userEmail: '' } }))
    store.dispatch(idEditor.markSaved({ location: SaveLocation.Cloud, save: { id: 's1', name: 'LCD Ishmael', userId: 'me' }, savedHash: hashCard(idEditor.selectInfo(store.getState())) }))
    if (unsaved) store.dispatch(idEditor.updateBaseField('title', 'Edited'))
    const onClose = jest.fn()
    render(<Provider store={store}><CardEditorContext.Provider value={idEditor}><ShareDialog onClose={onClose}/></CardEditorContext.Provider></Provider>)
    return { store, onClose }
}

const linkValue = () => (screen.getByLabelText('Share link') as HTMLInputElement).value

describe('ShareDialog', () => {
    beforeEach(() => {
        mockSummary = shared(null)
        mockPush.mockReset()
        mockEnsure.mockReset().mockResolvedValue({ id: 's1', name: 'LCD Ishmael' })
        mockShare.mockReset().mockResolvedValue(shared())
        mockUnshare.mockReset().mockResolvedValue(shared(null))
        mockCopy.mockReset().mockResolvedValue({ ok: true })
    })

    it('saves to the cloud, turns the link on and copies it', async () => {
        setup()
        fireEvent.click(screen.getByRole('button', { name: 'Create and copy' }))

        await waitFor(() => expect(mockCopy).toHaveBeenCalledWith(expect.stringMatching(LINK)))
        expect(mockEnsure).toHaveBeenCalled()
        expect(mockShare).toHaveBeenCalledWith({ saveMode: 'ID', saveId: 's1', newCode: false })
    })

    it('copies the link of a shared save without saving again', async () => {
        mockSummary = shared()
        setup()

        expect(linkValue()).toMatch(LINK)
        fireEvent.click(screen.getByRole('button', { name: 'Copy' }))

        await waitFor(() => expect(mockCopy).toHaveBeenCalledWith(expect.stringMatching(LINK)))
        expect(mockEnsure).not.toHaveBeenCalled()
        expect(mockShare).not.toHaveBeenCalled()
    })

    it('offers to save when the card has changes the link does not show yet', async () => {
        mockSummary = shared()
        setup({ unsaved: true })

        fireEvent.click(screen.getByRole('button', { name: 'Save now' }))

        await waitFor(() => expect(mockEnsure).toHaveBeenCalled())
        expect(mockShare).not.toHaveBeenCalled()
    })

    it('makes a new link only after confirming', async () => {
        mockSummary = shared()
        setup()

        fireEvent.click(screen.getByRole('button', { name: 'New link' }))
        expect(mockShare).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Make new link' }))

        await waitFor(() => expect(mockShare).toHaveBeenCalledWith({ saveMode: 'ID', saveId: 's1', newCode: true }))
    })

    it('turns the link off after confirming, and can be cancelled', async () => {
        mockSummary = shared()
        setup()

        fireEvent.click(screen.getByRole('button', { name: 'Turn off link' }))
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(mockUnshare).not.toHaveBeenCalled()

        fireEvent.click(screen.getByRole('button', { name: 'Turn off link' }))
        fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
        await waitFor(() => expect(mockUnshare).toHaveBeenCalledWith({ saveMode: 'ID', saveId: 's1' }))
    })

    it('opens the new post page with the saved card and its open page chosen', async () => {
        const { store, onClose } = setup()
        const pageId = idEditor.selectOpenPage(store.getState()).id
        fireEvent.click(screen.getByRole('button', { name: 'Post to forum' }))

        await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/new-post?save=s1&type=Identity&page=${pageId}`))
        expect(onClose).toHaveBeenCalled()
    })

    it('does not share when the cloud save fails', async () => {
        mockEnsure.mockResolvedValue(null)
        const { store } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Create and copy' }))

        await waitFor(() => expect(store.getState().alert.value.map(alert => alert.status)).toContain('Failure'))
        expect(mockShare).not.toHaveBeenCalled()
    })
})
