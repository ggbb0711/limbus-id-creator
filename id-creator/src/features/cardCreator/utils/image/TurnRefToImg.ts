import { domToBlob, domToPng, Options } from 'modern-screenshot';

const ASSET_WAIT_MS = 5000
const SINGLE_LINE_ATTRIBUTE = 'data-capture-single-line'
const FIT_CONTENT_CLASSES = ['name-field', 'title-field']
const WIDTH_PROPERTIES = ['width', 'inline-size']
const MARGIN_BASELINE_CSS = ':where(*){margin:0}'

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
    return Array.from(el.childNodes).some(child => child.nodeType === Node.TEXT_NODE && !!child.textContent?.trim())
}

function isSingleLine(el: HTMLElement): boolean {
    const style = getComputedStyle(el)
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
