import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import MonumetricScript from './MonumetricScript'

const visitorLocation = { geo: { country: 'VN', ip: '203.0.113.1' } }
const placeholder = 'USER_GEOS_MACRO'

function runInlineScript() {
    const page = document.createElement('div')
    page.innerHTML = renderToStaticMarkup(<MonumetricScript/>)
    const inline = page.querySelector('script:not([src])')
    new Function(inline?.textContent ?? '')()
}

function configure(configuration: Record<string, unknown>) {
    const tag = (window.$MMT ?? {}) as { configuration?: Record<string, unknown> }
    tag.configuration = configuration
    return tag.configuration
}

describe('MonumetricScript', () => {
    beforeEach(() => {
        delete window.$MMT
        runInlineScript()
    })

    afterEach(() => { delete window.$MMT })

    it('keeps the visitor location when the second script replaces it with a placeholder', () => {
        configure({ user_geos: visitorLocation, pin: 'first' })
        expect(configure({ user_geos: placeholder, pin: 'second' })).toEqual({ user_geos: visitorLocation, pin: 'second' })
    })

    it('uses the location of the second script when it is filled in', () => {
        const newer = { geo: { country: 'US', ip: '203.0.113.2' } }
        configure({ user_geos: visitorLocation })
        expect(configure({ user_geos: newer })).toEqual({ user_geos: newer })
    })

    it('leaves the placeholder when no location is known', () => {
        expect(configure({ user_geos: placeholder })).toEqual({ user_geos: placeholder })
    })

    it('keeps commands that were queued before it ran', () => {
        const cmd = { push: jest.fn() }
        window.$MMT = { cmd }
        runInlineScript()
        expect(window.$MMT.cmd).toBe(cmd)
    })

    it('hydrates without a warning when an ad loader puts its own script above it', async () => {
        const container = document.createElement('div')
        container.innerHTML = renderToString(<MonumetricScript/>)
        const injected = document.createElement('script')
        injected.src = 'https://pagead2.googlesyndication.com/pagead/managed/js/adsense/show_ads_impl.js'
        injected.setAttribute('fetchpriority', 'high')
        container.prepend(injected)
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined)

        await act(async () => { hydrateRoot(container, <MonumetricScript/>) })

        expect(error.mock.calls.filter(call => String(call[0]).includes('hydrat'))).toEqual([])
        error.mockRestore()
    })
})
