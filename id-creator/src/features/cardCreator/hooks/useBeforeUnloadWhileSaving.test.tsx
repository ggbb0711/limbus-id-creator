import { act, renderHook } from '@testing-library/react'
import { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { SaveJobType, captureStarted, jobFailed, queueJob } from 'features/cardCreator/stores/SaveJobSlice'
import { makeStore } from 'stores/AppStore'
import { useBeforeUnloadWhileSaving } from './useBeforeUnloadWhileSaving'

const unloadPrevented = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
}

describe('useBeforeUnloadWhileSaving', () => {
    it('warns before leaving only while a save job is running', () => {
        const store = makeStore()
        renderHook(() => useBeforeUnloadWhileSaving(), { wrapper: ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider> })

        act(() => { store.dispatch(queueJob({ id: 'j1', type: SaveJobType.Create, mode: 'ID', saveId: 's1', name: 'Save', loadId: 0 })) })
        expect(unloadPrevented()).toBe(false)

        act(() => { store.dispatch(captureStarted('j1')) })
        expect(unloadPrevented()).toBe(true)

        act(() => { store.dispatch(jobFailed({ id: 'j1', error: 'x', failedLabels: [], conflict: false })) })
        expect(unloadPrevented()).toBe(false)
    })
})
