import { domToPng, type Options } from 'modern-screenshot'
import TurnRefToImg, { fetchCaptureImage } from './TurnRefToImg'

jest.mock('modern-screenshot', () => ({ domToPng: jest.fn() }))

type DomToPng = (node: Node, options?: Options) => Promise<string>

const DATA_URL = 'data:image/png;base64,AAAA'
const mockedDomToPng = jest.mocked<DomToPng>(domToPng)

let lastClone: HTMLElement | null = null

function captureOptions(): Options {
    const options = mockedDomToPng.mock.calls[0][1]
    if (!options) throw new Error('domToPng was called without options')
    return options
}

function setFontsReady(ready: Promise<unknown>) {
    Object.defineProperty(document, 'fonts', { value: { ready }, configurable: true })
}

function setReadOnly<T extends object>(target: T, key: string, value: unknown) {
    Object.defineProperty(target, key, { value, configurable: true })
}

function mount(html: string): HTMLElement {
    const el = document.createElement('div')
    el.innerHTML = html
    document.body.appendChild(el)
    setReadOnly(el, 'scrollWidth', 800)
    setReadOnly(el, 'scrollHeight', 600)
    return el
}

const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
}

describe('TurnRefToImg', () => {
    beforeEach(() => {
        lastClone = null
        setFontsReady(Promise.resolve())
        mockedDomToPng.mockReset()
        mockedDomToPng.mockImplementation(async (node, options) => {
            const clone = (node as HTMLElement).cloneNode(true) as HTMLElement
            for (const child of [clone, ...Array.from(clone.querySelectorAll('*'))]) {
                await options?.onCloneEachNode?.(child)
            }
            lastClone = clone
            return DATA_URL
        })
    })

    afterEach(() => {
        document.body.innerHTML = ''
        jest.useRealTimers()
    })

    it('captures the element at its full scroll size and returns the data url', async () => {
        const el = mount('')

        await expect(TurnRefToImg({ current: el })).resolves.toBe(DATA_URL)

        expect(mockedDomToPng).toHaveBeenCalledWith(el, expect.objectContaining({ width: 800, height: 600 }))
    })

    it('waits for the fonts to be ready before capturing', async () => {
        let releaseFonts: () => void = () => {}
        setFontsReady(new Promise<void>(resolve => { releaseFonts = resolve }))
        const el = mount('')

        const capture = TurnRefToImg({ current: el })
        await flush()
        expect(mockedDomToPng).not.toHaveBeenCalled()

        releaseFonts()
        await capture
        expect(mockedDomToPng).toHaveBeenCalledTimes(1)
    })

    it('waits for an image that is still loading before capturing', async () => {
        const el = mount('<img src="/Images/status-effect/Burn.webp" />')
        const img = el.querySelector('img')!
        setReadOnly(img, 'complete', false)

        const capture = TurnRefToImg({ current: el })
        await flush()
        expect(mockedDomToPng).not.toHaveBeenCalled()

        img.dispatchEvent(new Event('load'))
        await capture
        expect(mockedDomToPng).toHaveBeenCalledTimes(1)
    })

    it('captures anyway when an image never finishes loading', async () => {
        jest.useFakeTimers()
        const el = mount('<img src="/Images/status-effect/Burn.webp" />')
        setReadOnly(el.querySelector('img')!, 'complete', false)

        const capture = TurnRefToImg({ current: el })
        await jest.advanceTimersByTimeAsync(5000)

        await expect(capture).resolves.toBe(DATA_URL)
    })

    it('filters out only images that finished loading without any pixels', async () => {
        const el = mount('')
        await TurnRefToImg({ current: el })
        const { filter } = captureOptions()

        const broken = document.createElement('img')
        setReadOnly(broken, 'complete', true)
        setReadOnly(broken, 'naturalWidth', 0)
        const loaded = document.createElement('img')
        setReadOnly(loaded, 'complete', true)
        setReadOnly(loaded, 'naturalWidth', 15)
        const loading = document.createElement('img')
        setReadOnly(loading, 'complete', false)
        setReadOnly(loading, 'naturalWidth', 0)

        expect(filter?.(broken)).toBe(false)
        expect(filter?.(loaded)).toBe(true)
        expect(filter?.(loading)).toBe(true)
        expect(filter?.(document.createElement('p'))).toBe(true)
    })

    it('stops single line text from wrapping in the capture', async () => {
        const el = mount('<p class="single" style="line-height: 20px">Skill name here</p><p class="multi" style="line-height: 20px">Long description</p>')
        setReadOnly(el.querySelector('.single')!, 'scrollHeight', 20)
        setReadOnly(el.querySelector('.multi')!, 'scrollHeight', 60)

        await TurnRefToImg({ current: el })

        expect(lastClone!.querySelector<HTMLElement>('.single')!.style.whiteSpace).toBe('nowrap')
        expect(lastClone!.querySelector<HTMLElement>('.multi')!.style.whiteSpace).toBe('')
    })

    it.each(['strong', 'em'])('keeps inline %s text inside a multi line paragraph able to wrap', async (tag) => {
        const el = mount(`<p class="multi" style="line-height: 20px">Long <${tag} class="inline" style="display: inline">formatted description</${tag}> text</p>`)
        setReadOnly(el.querySelector('.multi')!, 'scrollHeight', 60)

        await TurnRefToImg({ current: el })

        expect(lastClone!.querySelector<HTMLElement>('.inline')!.style.whiteSpace).toBe('')
    })

    it('stops a single line paragraph made only of formatted text from wrapping', async () => {
        const el = mount('<p class="single" style="line-height: 20px"><strong style="display: inline">On Use</strong></p>')
        setReadOnly(el.querySelector('.single')!, 'scrollHeight', 20)

        await TurnRefToImg({ current: el })

        expect(lastClone!.querySelector<HTMLElement>('.single')!.style.whiteSpace).toBe('nowrap')
    })

    it('leaves no capture markers on the page or in the capture', async () => {
        const el = mount('<p style="line-height: 20px">Name</p>')
        setReadOnly(el.querySelector('p')!, 'scrollHeight', 20)

        await TurnRefToImg({ current: el })

        expect(el.querySelector('[data-capture-single-line]')).toBeNull()
        expect(lastClone!.querySelector('[data-capture-single-line]')).toBeNull()
    })

    it('removes the capture markers from the page when the capture fails', async () => {
        mockedDomToPng.mockRejectedValueOnce(new Error('canvas tainted'))
        const el = mount('<p style="line-height: 20px">Name</p>')
        setReadOnly(el.querySelector('p')!, 'scrollHeight', 20)

        await expect(TurnRefToImg({ current: el })).rejects.toThrow('canvas tainted')

        expect(el.querySelector('[data-capture-single-line]')).toBeNull()
    })

    it('adds a zero margin baseline to the capture so browser default margins do not shift text', async () => {
        const el = mount('')
        await TurnRefToImg({ current: el })
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        const existing = document.createElement('style')
        svg.appendChild(existing)

        await captureOptions().onCreateForeignObjectSvg?.(svg)

        const baseline = svg.firstElementChild!
        expect(baseline.tagName.toLowerCase()).toBe('style')
        expect(baseline).not.toBe(existing)
        expect(baseline.textContent).toBe(':where(*){margin:0}')
    })

    it('lets the name and title fields size to their text but keeps their height', async () => {
        const el = mount('<div class="name-field"></div><div class="title-field"></div><div class="other"></div>')
        mockedDomToPng.mockImplementationOnce(async (_node, options) => {
            const fields = ['name-field', 'title-field', 'other'].map(name => {
                const field = document.createElement('div')
                field.className = name
                field.style.width = '320px'
                field.style.inlineSize = '320px'
                field.style.height = '45px'
                return field
            })
            for (const field of fields) await options?.onCloneEachNode?.(field)
            const [name, title, other] = fields
            expect(name.style.width).toBe('')
            expect(name.style.inlineSize).toBe('')
            expect(name.style.height).toBe('45px')
            expect(title.style.width).toBe('')
            expect(other.style.width).toBe('320px')
            return DATA_URL
        })

        await expect(TurnRefToImg({ current: el })).resolves.toBe(DATA_URL)
    })
})

describe('fetchCaptureImage', () => {
    const S3_URL = 'https://bucket.s3.us-east-1.amazonaws.com/img/a.webp'
    const mockedFetch = jest.fn()

    beforeEach(() => {
        mockedFetch.mockReset()
        global.fetch = mockedFetch
    })

    it('fetches a cross origin image from a separate capture url and returns a data url', async () => {
        mockedFetch.mockResolvedValue({ ok: true, blob: async () => new Blob(['img'], { type: 'image/webp' }) })

        const result = await fetchCaptureImage(S3_URL)

        expect(mockedFetch).toHaveBeenCalledWith(`${S3_URL}?capture=1`, { mode: 'cors' })
        expect(result).toMatch(/^data:image\/webp;base64,/)
    })

    it('appends the capture param to an existing query string', async () => {
        mockedFetch.mockResolvedValue({ ok: true, blob: async () => new Blob(['img'], { type: 'image/webp' }) })

        await fetchCaptureImage(`${S3_URL}?v=2`)

        expect(mockedFetch).toHaveBeenCalledWith(`${S3_URL}?v=2&capture=1`, { mode: 'cors' })
    })

    it.each([
        ['a same origin path', '/images/coin.webp'],
        ['a data url', 'data:image/png;base64,AAAA'],
    ])('leaves %s to the default loader', async (_, url) => {
        await expect(fetchCaptureImage(url)).resolves.toBe(false)
        expect(mockedFetch).not.toHaveBeenCalled()
    })

    it('falls back to the default loader when the capture request fails', async () => {
        mockedFetch.mockResolvedValueOnce({ ok: false })
        mockedFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

        await expect(fetchCaptureImage(S3_URL)).resolves.toBe(false)
        await expect(fetchCaptureImage(S3_URL)).resolves.toBe(false)
    })
})
