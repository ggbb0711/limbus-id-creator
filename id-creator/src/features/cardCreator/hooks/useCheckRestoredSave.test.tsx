import { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { act, renderHook, waitFor } from '@testing-library/react'
import { SaveLocation } from 'features/cardCreator/constants'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { makeStore } from 'stores/AppStore'
import { setCredentials } from 'stores/slices/AuthSlice'
import { useCheckRestoredSave } from './useCheckRestoredSave'

const mockGetSave = jest.fn()

jest.mock('features/cardCreator/api/SaveInfoApi', () => ({
    SaveInfoApi: { endpoints: { getSave: { initiate: (args: unknown) => () => mockGetSave(args) } } },
}))

const KNOWN_TIME = '2026-01-01T00:00:00.123456Z'
const SAME_TIME_FROM_DB = '2026-01-01T00:00:00.123456'
const NEWER_TIME = '2026-01-01T00:05:00'

const serverSave = (saveTime: string, name = 'My save') =>
    ({ data: { id: 's1', name, saveTime, updateTime: saveTime, saveInfo: createIdInfo({ title: 'From cloud' }) } })

function setup({ loggedIn = true } = {}) {
    const store = makeStore()
    const logIn = () => store.dispatch(setCredentials({ accessToken: 't', user: { id: 'me', userEmail: '', userName: '', userIcon: '' } }))
    if (loggedIn) logIn()
    store.dispatch(idEditor.loadSave(createIdInfo({ title: 'Mine' }), SaveLocation.Cloud, { id: 's1', name: 'My save', saveTime: KNOWN_TIME, userId: 'me' }))
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>
    const { result } = renderHook(() => useCheckRestoredSave(idEditor, true), { wrapper })
    const active = () => idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)
    const title = () => idEditor.selectInfo(store.getState()).title
    return { store, result, logIn, active, title }
}

const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })

describe('useCheckRestoredSave', () => {
    beforeEach(() => mockGetSave.mockReset().mockResolvedValue(serverSave(NEWER_TIME)))

    it('checks once, only after login is restored', async () => {
        const { logIn } = setup({ loggedIn: false })
        await settle()
        expect(mockGetSave).not.toHaveBeenCalled()

        act(() => { logIn() })
        await settle()
        expect(mockGetSave.mock.calls).toEqual([[{ saveId: 's1', saveMode: 'ID' }]])
    })

    it('does not offer an update when the save did not change', async () => {
        mockGetSave.mockResolvedValue(serverSave(SAME_TIME_FROM_DB))
        const { result, title } = setup()
        await settle()
        expect(result.current).toBeNull()
        expect(title()).toBe('Mine')
    })

    it('loads the newer version only after the user chooses to update', async () => {
        const { result, active, title } = setup()
        await waitFor(() => expect(result.current).toMatchObject({ name: 'My save', isUnsaved: false }))
        expect(title()).toBe('Mine')

        act(() => result.current?.update())

        expect(title()).toBe('From cloud')
        expect(active()).toMatchObject({ id: 's1', saveTime: NEWER_TIME })
        expect(result.current).toBeNull()
    })

    it('keeps the card and its old save time when the user keeps theirs, so saving still conflicts', async () => {
        const { store, result, active, title } = setup()
        await waitFor(() => expect(result.current).not.toBeNull())
        act(() => { store.dispatch(idEditor.updateBaseField('title', 'Edited')) })
        expect(result.current?.isUnsaved).toBe(true)

        act(() => result.current?.keepMine())

        expect(title()).toBe('Edited')
        expect(active()?.saveTime).toBe(KNOWN_TIME)
        expect(result.current).toBeNull()
    })

    it.each([
        ['deleted', 404],
        ['owned by someone else', 403],
    ])('forgets a save that is %s but keeps the card', async (_, status) => {
        mockGetSave.mockResolvedValue({ error: { status } })
        const { active, title } = setup()
        await waitFor(() => expect(active()).toBeNull())
        expect(title()).toBe('Mine')
    })

    it('keeps the save when the server cannot be reached', async () => {
        mockGetSave.mockResolvedValue({ error: { status: 'FETCH_ERROR' } })
        const { result, active } = setup()
        await settle()
        expect(active()?.id).toBe('s1')
        expect(result.current).toBeNull()
    })

    it('ignores the answer when another card was loaded meanwhile', async () => {
        let answer!: (value: unknown) => void
        mockGetSave.mockReturnValue(new Promise(resolve => { answer = resolve }))
        const { store, result, active } = setup()
        act(() => { store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, { id: 's2', name: 'Other', userId: 'me' })) })
        answer({ error: { status: 404 } })
        await settle()
        expect(active()?.id).toBe('s2')
        expect(result.current).toBeNull()
    })
})
