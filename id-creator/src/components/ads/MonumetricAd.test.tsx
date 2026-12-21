import { act, cleanup, render } from '@testing-library/react'
import MonumetricAd from './MonumetricAd'
import { MonumetricUnit } from './monumetricUnits'

const originalMatchMedia = window.matchMedia
const originalPushState = window.history.pushState
const footerSlots = () => document.querySelectorAll(`[id="mmt-${MonumetricUnit.FooterInScreen}"]`)

function setViewportMatches(matches: boolean) {
    window.matchMedia = (query: string) => ({ ...originalMatchMedia(query), matches })
}

function fakeTag({ throwsOnNavigation = false, throwsOnRequest = false, claimsSlots = true } = {}) {
    const requested: string[] = []
    let placements: HTMLElement[] = []
    let onNavigate = () => {}
    let isEnabled = false

    function runCommand(command: () => void) {
        command()
        if (throwsOnRequest) throw new Error('ad script failed')
        const slot = window.$MMT?.display?.slots.pop()
        if (!slot) throw new Error('a command must push a slot')
        const div = document.querySelector<HTMLElement>(`[id="mmt-${slot[0]}"]:not(.mmt-primary)`)
        if (!div) return
        if (!claimsSlots) {
            requested.push(slot[0])
            return
        }
        div.classList.add('mmt-primary')
        placements.push(div)
        requested.push(slot[0])
    }

    function load() {
        const queued = window.$MMT?.cmd ?? []
        window.$MMT = {
            cmd: { push: runCommand },
            display: { slots: [] },
            spa: {
                setCallback(callback) {
                    onNavigate = callback
                    setTimeout(callback)
                    if (isEnabled) return
                    isEnabled = true
                    const pushState = window.history.pushState
                    window.history.pushState = function (...args) {
                        if (throwsOnNavigation) throw new Error('ad script failed')
                        placements.forEach(div => div.parentNode!.removeChild(div))
                        placements = []
                        onNavigate()
                        pushState.apply(window.history, args)
                    }
                },
            },
        }
        if (Array.isArray(queued)) queued.forEach(runCommand)
    }

    return { load, requested }
}

function navigate(path: string) {
    act(() => {
        window.history.pushState(null, '', path)
        jest.runAllTimers()
    })
}

describe('MonumetricAd', () => {
    beforeEach(() => jest.useFakeTimers())

    afterEach(() => {
        cleanup()
        jest.useRealTimers()
        jest.restoreAllMocks()
        window.matchMedia = originalMatchMedia
        window.history.pushState = originalPushState
        window.history.replaceState(null, '', '/')
        delete window.$MMT
    })

    it('requests every unit queued before the tag loads', () => {
        const tag = fakeTag()
        render(<>
            <MonumetricAd unit={MonumetricUnit.FooterInScreen}/>
            <MonumetricAd unit={MonumetricUnit.HeaderInScreen}/>
        </>)
        tag.load()
        expect(tag.requested).toEqual([MonumetricUnit.FooterInScreen, MonumetricUnit.HeaderInScreen])
    })

    it('requests the ad once across re-renders', () => {
        const tag = fakeTag()
        tag.load()
        const { rerender } = render(<MonumetricAd unit={MonumetricUnit.FooterInScreen}/>)
        rerender(<MonumetricAd unit={MonumetricUnit.FooterInScreen}/>)
        expect(tag.requested).toEqual([MonumetricUnit.FooterInScreen])
    })

    it('requests the ad again after navigation', () => {
        const tag = fakeTag()
        tag.load()
        render(<MonumetricAd unit={MonumetricUnit.FooterInScreen}/>)
        navigate('/forum')
        expect(tag.requested).toEqual([MonumetricUnit.FooterInScreen, MonumetricUnit.FooterInScreen])
        expect(footerSlots()).toHaveLength(1)
    })

    it('navigates and refills after the visitor closed the ad', async () => {
        const tag = fakeTag()
        tag.load()
        render(<MonumetricAd unit={MonumetricUnit.FooterInScreen}/>)
        await act(async () => footerSlots()[0].remove())
        navigate('/forum')
        expect(window.location.pathname).toBe('/forum')
        expect(tag.requested).toHaveLength(2)
    })

    it('still navigates when the ad script fails', () => {
        const tag = fakeTag({ throwsOnNavigation: true })
        tag.load()
        render(<MonumetricAd unit={MonumetricUnit.FooterInScreen}/>)
        navigate('/forum')
        expect(window.location.pathname).toBe('/forum')
    })

    it('stops requesting slots that the ad script leaves unfilled', () => {
        const tag = fakeTag({ claimsSlots: false })
        tag.load()
        render(<>
            <MonumetricAd unit={MonumetricUnit.FooterInScreen}/>
            <MonumetricAd unit={MonumetricUnit.HeaderInScreen}/>
        </>)
        act(() => { jest.advanceTimersByTime(10) })
        expect(jest.getTimerCount()).toBe(0)
        expect(tag.requested.length).toBeLessThanOrEqual(4)
    })

    it('keeps the page rendered when the ad script fails on a request', () => {
        jest.spyOn(console, 'error').mockImplementation(() => {})
        fakeTag({ throwsOnRequest: true }).load()
        const { getByText } = render(<><p>Post</p><MonumetricAd unit={MonumetricUnit.FooterInScreen}/></>)
        expect(getByText('Post')).toBeInTheDocument()
    })

    it.each([
        { matches: false, expected: [] },
        { matches: true, expected: [MonumetricUnit.StickySidebar] },
    ])('requests a size limited unit only when the viewport fits: $matches', ({ matches, expected }) => {
        setViewportMatches(matches)
        const tag = fakeTag()
        tag.load()
        render(<MonumetricAd unit={MonumetricUnit.StickySidebar}/>)
        expect(tag.requested).toEqual(expected)
    })
})
