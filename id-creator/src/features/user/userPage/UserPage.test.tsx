import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { appConfig } from 'config/env.client'
import { makeStore } from 'stores/AppStore'
import UserPage from './UserPage'

const mockListeners = new Set<() => void>()
const realReplaceState = window.history.replaceState.bind(window.history)

jest.mock('next/navigation', () => {
    const { useEffect, useReducer } = jest.requireActual<typeof import('react')>('react')
    return {
        useRouter: () => ({ push: jest.fn() }),
        usePathname: () => '/user/u1',
        useSearchParams: () => {
            const [, rerender] = useReducer((n: number) => n + 1, 0)
            useEffect(() => {
                mockListeners.add(rerender)
                return () => { mockListeners.delete(rerender) }
            }, [])
            return new URLSearchParams(window.location.search)
        },
    }
})
jest.mock('hooks/useAuth', () => ({ useAuth: () => ({ user: null, isInitializing: false }) }))
jest.mock('features/user/api/UserApi', () => ({
    useGetUserQuery: () => ({ data: undefined, isFetching: true, isLoading: true }),
    useUpdateUserMutation: () => [jest.fn(), { isLoading: false }],
}))
const mockUsePaginatedPosts = jest.fn()
jest.mock('features/post/hooks/usePaginatedPosts', () => ({ usePaginatedPosts: (...args: unknown[]) => mockUsePaginatedPosts(...args) }))

function setup(search = '') {
    realReplaceState(null, '', `/user/u1${search}`)
    render(<Provider store={makeStore()}><UserPage initialUser={{ id: 'u1', userName: 'Faust', userIcon: '/f.webp', createdAt: '2024-01-01T00:00:00', owned: false }}/></Provider>)
}

const lastFilter = () => mockUsePaginatedPosts.mock.calls[mockUsePaginatedPosts.mock.calls.length - 1]

describe('UserPage', () => {
    beforeAll(() => { Element.prototype.scrollIntoView = jest.fn() })

    beforeEach(() => {
        mockUsePaginatedPosts.mockReturnValue({ postList: [], maxCount: 0, pageSize: 10, isLoading: true, error: undefined, refetch: jest.fn() })
        jest.spyOn(window.history, 'replaceState').mockImplementation((_data, _unused, url) => {
            realReplaceState(null, '', String(url))
            mockListeners.forEach(listener => listener())
        })
    })

    afterEach(() => {
        jest.useRealTimers()
        jest.restoreAllMocks()
    })

    it('renders the server-provided profile on the first render, not a spinner', () => {
        setup()
        expect(screen.getByText('Faust')).toBeInTheDocument()
        expect(screen.queryByText(/Fetching user/)).not.toBeInTheDocument()
        expect(screen.getByAltText("Faust's avatar")).toBeInTheDocument()
    })

    it('asks for the user posts with the page, search, tags and sort from the url', () => {
        setup('?page=2&q=burn&tag=Faust&tag=bogus&sort=Title')
        expect(lastFilter()).toEqual([2, { userId: 'u1', title: 'burn', tag: ['Faust'], sortedBy: 'Title' }])
    })

    it('shows the filters to a visitor who is not logged in', () => {
        setup()
        expect(screen.getByLabelText('Post name:')).toBeInTheDocument()
        expect(screen.getByLabelText('Tags:')).toBeInTheDocument()
        expect(screen.getByLabelText('Sort posts by')).toBeInTheDocument()
    })

    it('writes the search to the url once after typing and keeps the user in the request', () => {
        jest.useFakeTimers()
        setup()
        fireEvent.change(screen.getByLabelText('Post name:'), { target: { value: 'b' } })
        fireEvent.change(screen.getByLabelText('Post name:'), { target: { value: 'bleed' } })
        expect(window.history.replaceState).not.toHaveBeenCalled()

        act(() => { jest.advanceTimersByTime(appConfig.timing.searchDebounceMs) })

        expect(window.history.replaceState).toHaveBeenCalledTimes(1)
        expect(window.location.search).toBe('?q=bleed')
        expect(lastFilter()).toEqual([0, { userId: 'u1', title: 'bleed', tag: [], sortedBy: 'Latest' }])
    })
})
