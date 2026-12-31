import { cleanup, render } from '@testing-library/react'
import PurifyDigitalAd from './PurifyDigitalAd'

let mockPathname = '/'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

const AD_UNIT_PATH = '/23368375120/1044__limbus-company-id-creator.com__default__InFold'
const AD_DIV_ID = 'div-gpt-ad-limbus-company-id-creatorcomInFold'

function runQueuedCommands() {
    window.googletag.cmd?.forEach(command => command())
}

function fakeGoogletag() {
    const slot = { addService: jest.fn(), setConfig: jest.fn() }
    slot.addService.mockReturnValue(slot)
    const pubads = { refresh: jest.fn() }
    const tag = {
        cmd: [] as Array<() => void>,
        defineSlot: jest.fn().mockReturnValue(slot),
        pubads: jest.fn().mockReturnValue(pubads),
        setConfig: jest.fn(),
        enableServices: jest.fn(),
        display: jest.fn(),
        destroySlots: jest.fn(),
    }
    return { tag, slot, pubads }
}

describe('PurifyDigitalAd', () => {
    afterEach(() => {
        cleanup()
        mockPathname = '/'
        Reflect.deleteProperty(window, 'googletag')
    })

    it('renders the ad container', () => {
        const { container } = render(<PurifyDigitalAd/>)
        expect(container.querySelector(`#${AD_DIV_ID}`)).toBeInTheDocument()
    })

    it('queues a command before gpt has loaded', () => {
        render(<PurifyDigitalAd/>)
        expect(window.googletag.cmd?.length).toBeGreaterThan(0)
    })

    it('queues a command when googletag already exists without a queue', () => {
        window.googletag = {}
        expect(() => render(<PurifyDigitalAd/>)).not.toThrow()
        expect(window.googletag.cmd?.length).toBeGreaterThan(0)
    })

    it('defines and displays the slot', () => {
        const { tag, slot, pubads } = fakeGoogletag()
        window.googletag = tag
        render(<PurifyDigitalAd/>)
        runQueuedCommands()
        expect(tag.defineSlot).toHaveBeenCalledWith(AD_UNIT_PATH, [1, 1], AD_DIV_ID)
        expect(slot.addService).toHaveBeenCalledWith(pubads)
        expect(tag.enableServices).toHaveBeenCalled()
        expect(tag.display).toHaveBeenCalledWith(AD_DIV_ID)
    })

    it('requests only its own slot so Monumetric keeps control of its slots', () => {
        const { tag, slot, pubads } = fakeGoogletag()
        window.googletag = tag
        render(<PurifyDigitalAd/>)
        runQueuedCommands()
        expect(pubads.refresh).toHaveBeenCalledTimes(1)
        expect(pubads.refresh).toHaveBeenCalledWith([slot])
        expect(tag.display.mock.invocationCallOrder[0]).toBeLessThan(pubads.refresh.mock.invocationCallOrder[0])
    })

    it('disables initial load before enabling services and collapses only its own slot', () => {
        const { tag, slot } = fakeGoogletag()
        window.googletag = tag
        render(<PurifyDigitalAd/>)
        runQueuedCommands()
        expect(tag.setConfig.mock.calls).toEqual([[{ disableInitialLoad: true }]])
        expect(tag.setConfig.mock.invocationCallOrder[0]).toBeLessThan(tag.enableServices.mock.invocationCallOrder[0])
        expect(slot.setConfig).toHaveBeenCalledWith({ collapseDiv: 'ON_NO_FILL' })
    })

    it('destroys the slot through the queue gpt installs after loading', () => {
        const { tag, slot } = fakeGoogletag()
        window.googletag = tag
        const { unmount } = render(<PurifyDigitalAd/>)
        runQueuedCommands()
        tag.cmd = { push: (command: () => void) => { command(); return 0 } } as unknown as Array<() => void>
        unmount()
        expect(tag.destroySlots).toHaveBeenCalledWith([slot])
    })

    it('destroys the slot on unmount', () => {
        const { tag, slot } = fakeGoogletag()
        window.googletag = tag
        const { unmount } = render(<PurifyDigitalAd/>)
        unmount()
        runQueuedCommands()
        expect(tag.destroySlots).toHaveBeenCalledWith([slot])
    })

    it('replaces the slot when the route changes', () => {
        const { tag, slot } = fakeGoogletag()
        window.googletag = tag
        const { rerender } = render(<PurifyDigitalAd/>)
        runQueuedCommands()
        tag.cmd = { push: (command: () => void) => { command(); return 0 } } as unknown as Array<() => void>
        mockPathname = '/forum'
        rerender(<PurifyDigitalAd/>)
        expect(tag.destroySlots).toHaveBeenCalledWith([slot])
        expect(tag.defineSlot).toHaveBeenCalledTimes(2)
        expect(tag.display).toHaveBeenCalledTimes(2)
    })
})
