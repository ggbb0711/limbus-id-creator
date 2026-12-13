import { domToBlob, domToPng, Options } from 'modern-screenshot';

const ASSET_WAIT_MS = 5000
const SINGLE_LINE_ATTRIBUTE = 'data-capture-single-line'
const FIT_CONTENT_CLASSES = ['name-field', 'title-field']
const WIDTH_PROPERTIES = ['width', 'inline-size']
const MARGIN_BASELINE_CSS = ':where(*){margin:0}'
const CAPTURE_CACHE_PARAM = 'capture=1'

function isCrossOriginHttp(url: string): boolean {
    try {
        const parsed = new URL(url, window.location.href)
        return parsed.protocol.startsWith('http') && parsed.origin !== window.location.origin
    } catch {
        return false
    }
}

function readAsDataUrl(blob: Blob): Promise<string | false> {
    return new Promise(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : false)
        reader.onerror = () => resolve(false)
        reader.readAsDataURL(blob)
    })
}

export async function fetchCaptureImage(url: string): Promise<string | false> {
    if (!isCrossOriginHttp(url)) return false
    try {
        const response = await fetch(`${url}${url.includes('?') ? '&' : '?'}${CAPTURE_CACHE_PARAM}`, { mode: 'cors' })
        if (!response.ok) return false
        return await readAsDataUrl(await response.blob())
    } catch {
        return false
    }
}

function waitForImage(img: HTMLImageElement): Promise<void> {
    const loaded = img.complete ? Promise.resolve() : new Promise<void>(resolve => {
        img.addEventListener('load', () => resolve(), { once: true })
        img.addEventListener('error', () => resolve(), { once: true })
    })
    return loaded.then(() => img.decode?.()).catch(() => undefined)
}

async function waitForAssets(el: HTMLElement): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<void>(resolve => { timer = setTimeout(resolve, ASSET_WAIT_MS) })
    const assets = Promise.all([
        document.fonts?.ready.catch(() => undefined),
        ...Array.from(el.querySelectorAll('img'), waitForImage),
    ])
    await Promise.race([assets, timeout])
    clearTimeout(timer)
}

function hasOwnText(el: Element): boolean {
    return Array.from(el.childNodes).some(child => {
        if (!child.textContent?.trim()) return false
        if (child.nodeType === Node.TEXT_NODE) return true
        return child instanceof HTMLElement && getComputedStyle(child).display === 'inline'
    })
}

function isSingleLine(el: HTMLElement): boolean {
    const style = getComputedStyle(el)
    if (style.display === 'inline') return false
    const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 16) * 1.2
    const contentHeight = el.scrollHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0)
    return contentHeight < lineHeight * 1.5
}

function markSingleLineText(el: HTMLElement): HTMLElement[] {
    const marked = Array.from(el.querySelectorAll<HTMLElement>('*'))
        .filter(node => hasOwnText(node) && isSingleLine(node))
    marked.forEach(node => node.setAttribute(SINGLE_LINE_ATTRIBUTE, ''))
    return marked
}

function addMarginBaseline(svg: SVGSVGElement) {
    const style = document.createElement('style')
    style.textContent = MARGIN_BASELINE_CSS
    svg.insertBefore(style, svg.firstChild)
}

function adjustClone(cloned: Node) {
    if (!(cloned instanceof HTMLElement)) return
    if (cloned.hasAttribute(SINGLE_LINE_ATTRIBUTE)) {
        cloned.removeAttribute(SINGLE_LINE_ATTRIBUTE)
        cloned.style.whiteSpace = 'nowrap'
    }
    if (FIT_CONTENT_CLASSES.some(name => cloned.classList.contains(name))) {
        WIDTH_PROPERTIES.forEach(property => cloned.style.removeProperty(property))
    }
}

async function render<T>(el: HTMLElement, renderer: (el: HTMLElement, options: Options) => Promise<T>, extra: Options = {}): Promise<T> {
    await waitForAssets(el)
    const marked = markSingleLineText(el)
    try {
        return await renderer(el, {
            ...extra,
            width: el.scrollWidth,
            height: el.scrollHeight,
            style: {
                transform: 'none',
                transformOrigin: 'top left',
            },
            fetchFn: fetchCaptureImage,
            filter: (node) => !(node instanceof HTMLImageElement && node.complete && node.naturalWidth === 0),
            onCloneEachNode: adjustClone,
            onCreateForeignObjectSvg: addMarginBaseline,
        })
    } finally {
        marked.forEach(node => node.removeAttribute(SINGLE_LINE_ATTRIBUTE))
    }
}

export function renderThumbnail(el: HTMLElement, { scale, quality }: { scale: number, quality: number }): Promise<Blob> {
    return render(el, domToBlob, { type: 'image/webp', quality, scale })
}

export default function TurnRefToImg(ref: React.RefObject<HTMLElement | null>): Promise<string> {
    return render(ref.current!, domToPng)
}
