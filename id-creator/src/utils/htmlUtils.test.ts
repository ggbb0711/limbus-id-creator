jest.mock('config/env.client', () => ({ clientEnv: { assetUrl: 'https://assets.test' } }))

import { sanitizeCardHtml, sanitizePostHtml, stripHtml } from './htmlUtils'

const parse = (html: string) => {
    const template = document.createElement('template')
    template.innerHTML = html
    return template.content
}

const PNG = 'data:image/png;base64,iVBORw0KGgo='

const normalize = (html: string) => {
    const template = document.createElement('template')
    template.innerHTML = html
    return template.innerHTML
}

describe('sanitizePostHtml', () => {
    it.each([
        ['<p>Hi<script>alert(1)</script></p>', 'script'],
        ['<img src="x" onerror="alert(1)">', '[onerror]'],
        ['<p onclick="alert(1)">x</p>', '[onclick]'],
        ['<b onmouseover="alert(1)">x</b>', '[onmouseover]'],
        ['<iframe src="https://evil.test"></iframe>', 'iframe'],
        ['<svg onload="alert(1)"><circle/></svg>', 'svg'],
        ['<form action="/x"><input name="a"></form>', 'form, input'],
        ['<style>body{display:none}</style><p>x</p>', 'style'],
        ['<object data="x.swf"></object>', 'object'],
    ])('removes dangerous markup from %s', (html, selector) => {
        expect(parse(sanitizePostHtml(html)).querySelector(selector)).toBeNull()
    })

    it.each([
        'javascript:alert(1)',
        'JaVaScRiPt:alert(1)',
        ' javascript:alert(1)',
        'data:text/html;base64,PHNjcmlwdD4=',
        'vbscript:msgbox(1)',
    ])('drops unsafe link %s', (href) => {
        const link = parse(sanitizePostHtml(`<a href="${href}">x</a>`)).querySelector('a')
        expect(link?.getAttribute('href')).toBeFalsy()
    })

    it('drops non-image data URIs on images', () => {
        const img = parse(sanitizePostHtml('<a href="data:image/svg+xml;base64,PHN2Zz4=">x</a>')).querySelector('a')
        expect(img?.getAttribute('href')).toBeFalsy()
    })

    it('keeps normal rich text', () => {
        const html = '<p><strong>Bold</strong> <u>under</u> <i>it</i> <s>gone</s></p><ul><li>one</li></ul><ol><li>two</li></ol><blockquote>q</blockquote>'
        expect(sanitizePostHtml(html)).toBe(html)
    })

    it('keeps safe links and adds rel to new-tab links', () => {
        const fragment = parse(sanitizePostHtml('<a href="https://limbuscompany.com" target="_blank">site</a><a href="/forum" target="_top">forum</a>'))
        const [external, internal] = Array.from(fragment.querySelectorAll('a'))
        expect(external.getAttribute('href')).toBe('https://limbuscompany.com')
        expect(external.getAttribute('rel')).toBe('noopener noreferrer')
        expect(internal.getAttribute('href')).toBe('/forum')
        expect(internal.hasAttribute('target')).toBe(false)
    })

    it('keeps base64 and site images and inline colours', () => {
        const fragment = parse(sanitizePostHtml(`<img src="${PNG}" alt="card"><img src="/Images/Coin.webp"><span style="color: red">red</span>`))
        const images = fragment.querySelectorAll('img')
        expect(images[0].getAttribute('src')).toBe(PNG)
        expect(images[1].getAttribute('src')).toBe('/Images/Coin.webp')
        expect(fragment.querySelector('span')?.getAttribute('style')).toBe('color: red')
    })

    it('does not keep card-only attributes', () => {
        const span = parse(sanitizePostHtml('<span contenteditable="true" data-status-effect="x">t</span>')).querySelector('span')
        expect(span?.hasAttribute('contenteditable')).toBe(false)
        expect(span?.hasAttribute('data-status-effect')).toBe(false)
    })

    it.each([null, undefined, ''])('returns an empty string for %p', (value) => {
        expect(sanitizePostHtml(value)).toBe('')
    })

    it.each([
        'data:text/html;base64,PHNjcmlwdD4=',
        'data:image/svg+xml;base64,PHN2Zz4=',
        'javascript:alert(1)',
    ])('drops unsafe image source %s', (src) => {
        const img = parse(sanitizePostHtml(`<img src="${src}">`)).querySelector('img')
        expect(img?.getAttribute('src')).toBeFalsy()
    })

    it.each(['image/jpeg', 'image/jpg', 'image/webp', 'image/gif'])('keeps %s base64 images', (type) => {
        const src = `data:${type};base64,AAAA`
        expect(parse(sanitizePostHtml(`<img src="${src}">`)).querySelector('img')?.getAttribute('src')).toBe(src)
    })

    it('keeps the text of disallowed tags but not of script or style', () => {
        const fragment = parse(sanitizePostHtml('<section>kept</section><script>bad()</script><style>p{}</style>'))
        expect(fragment.textContent).toBe('kept')
        expect(fragment.querySelector('section')).toBeNull()
    })

    it('keeps class, title and alt attributes', () => {
        const fragment = parse(sanitizePostHtml('<p class="c" title="t">x</p><img src="/a.webp" alt="a">'))
        expect(fragment.querySelector('p')?.getAttribute('class')).toBe('c')
        expect(fragment.querySelector('p')?.getAttribute('title')).toBe('t')
        expect(fragment.querySelector('img')?.getAttribute('alt')).toBe('a')
    })

    it('does not keep image sizes in posts', () => {
        expect(parse(sanitizePostHtml('<img src="/a.webp" width="40">')).querySelector('img')?.hasAttribute('width')).toBe(false)
    })

    it('keeps mailto, relative and anchor links', () => {
        const links = Array.from(parse(sanitizePostHtml('<a href="mailto:a@b.c">m</a><a href="post/1">r</a><a href="#top">h</a>')).querySelectorAll('a'))
        expect(links.map(link => link.getAttribute('href'))).toEqual(['mailto:a@b.c', 'post/1', '#top'])
    })

    it('removes html comments', () => {
        expect(sanitizePostHtml('<p>a<!-- secret -->b</p>')).not.toContain('secret')
    })

    it('escapes stray angle brackets in text', () => {
        const fragment = parse(sanitizePostHtml('<p>1 &lt; 2 &amp;&amp; 3 &gt; 2</p>'))
        expect(fragment.querySelector('p')?.textContent).toBe('1 < 2 && 3 > 2')
        expect(fragment.querySelector('p')?.children).toHaveLength(0)
    })
})

describe('sanitizeCardHtml', () => {
    it('stores static image sources as site paths, not asset host urls', () => {
        const html = '<img class="status-icon" src="https://assets.test/Images/status-effect/Burn.webp" alt="">'
        expect(parse(sanitizeCardHtml(html)).querySelector('img')?.getAttribute('src')).toBe('/Images/status-effect/Burn.webp')
    })

    it('keeps the attributes status-effect markup needs', () => {
        const html = '<span class="center-element" contenteditable="false" data-custom-coin-effect="coin-effect-1-custom-burn" style="color:red;"><img class="status-icon" src="/Images/status-effect/Burn.webp" alt="">Burn</span>'
        expect(normalize(sanitizeCardHtml(html))).toBe(normalize(html))
    })

    it('empties the alt of a status icon that sits next to its name', () => {
        const fragment = parse(sanitizeCardHtml('<span><img class="status-icon" src="/Images/status-effect/Burn.webp" alt="burn_icon">Burn</span>'))
        expect(fragment.querySelector('img')?.getAttribute('alt')).toBe('')
    })

    it('names a coin effect icon by its coin number', () => {
        const fragment = parse(sanitizeCardHtml("<span><img class='status-icon' src='/Images/status-effect/Coin_Effect_2.webp' alt='coin-effect-2' /></span>"))
        expect(fragment.querySelector('img')?.getAttribute('alt')).toBe('Coin 2')
    })

    it('leaves the alt of other images alone', () => {
        const fragment = parse(sanitizeCardHtml('<p><img src="/a.webp" alt="My art"></p>'))
        expect(fragment.querySelector('img')?.getAttribute('alt')).toBe('My art')
    })

    it('does not touch status icon alts in post html', () => {
        const fragment = parse(sanitizePostHtml('<p><img class="status-icon" src="/Images/status-effect/Burn.webp" alt="burn_icon"></p>'))
        expect(fragment.querySelector('img')?.getAttribute('alt')).toBe('burn_icon')
    })

    it('keeps data-status-effect but strips handlers inside it', () => {
        const fragment = parse(sanitizeCardHtml('<span data-status-effect="&lt;span&gt;Burn&lt;/span&gt;"><img src="x" onerror="alert(1)">Burn</span>'))
        const span = fragment.querySelector('span')
        expect(span?.getAttribute('data-status-effect')).toBe('<span>Burn</span>')
        expect(fragment.querySelector('[onerror]')).toBeNull()
        expect(span?.textContent).toBe('Burn')
    })

    it('keeps TipTap image sizes', () => {
        const img = parse(sanitizeCardHtml(`<img src="${PNG}" width="40" height="40">`)).querySelector('img')
        expect(img?.getAttribute('width')).toBe('40')
    })

    it('drops unsafe sources and handlers in card markup too', () => {
        const fragment = parse(sanitizeCardHtml('<img src="javascript:alert(1)" onload="x()"><a href="javascript:x()" target="_blank">a</a>'))
        expect(fragment.querySelector('img')?.getAttribute('src')).toBeFalsy()
        expect(fragment.querySelector('[onload]')).toBeNull()
        expect(fragment.querySelector('a')?.getAttribute('href')).toBeFalsy()
        expect(fragment.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer')
    })

    it('does not allow arbitrary data attributes', () => {
        expect(parse(sanitizeCardHtml('<span data-evil="1">x</span>')).querySelector('[data-evil]')).toBeNull()
    })
})

describe('stripHtml', () => {
    it('removes tags and decodes entities', () => {
        expect(stripHtml('<p>Hello&nbsp;<b>world</b> &amp; co</p>')).toBe('Hello world & co')
    })

    it('returns an empty string for markup-only input', () => {
        expect(stripHtml('<p><br></p>')).toBe('')
    })

    it('keeps words in separate blocks apart', () => {
        expect(stripHtml('<p>first</p><p>second</p><div>third<br>fourth</div>')).toBe('first second third fourth')
    })

    it('decodes numeric and named entities', () => {
        expect(stripHtml('caf&#233; &#x2014; &eacute;t&eacute; &lt;3 &quot;q&quot; &#39;s')).toBe('café — été <3 "q" \'s')
    })

    it('drops script and style content', () => {
        expect(stripHtml('<p>ok</p><script>alert(1)</script><style>p{}</style>')).toBe('ok')
    })

    it('handles a > inside an attribute', () => {
        expect(stripHtml('<a title="a > b" href="#">link</a>')).toBe('link')
    })

    it('handles comments and unclosed tags', () => {
        expect(stripHtml('<!-- hidden --><p>text <b>bold')).toBe('text bold')
    })

    it('does not split words around inline formatting', () => {
        expect(stripHtml('<p>Inflict Bur<b>n</b> and <u>Sink</u>ing</p>')).toBe('Inflict Burn and Sinking')
    })

    it('leaves out link targets and images', () => {
        expect(stripHtml('<p>See <a href="https://example.com">this guide</a><img src="/a.webp" alt="pic"></p>')).toBe('See this guide')
    })

    it('separates lines written with divs and line breaks', () => {
        expect(stripHtml('<div>line one</div><div>line two<br>line three</div>')).toBe('line one line two line three')
    })

    it('returns plain text unchanged apart from whitespace', () => {
        expect(stripHtml('  plain\n\ttext  ')).toBe('plain text')
    })

    it('returns an empty string for empty input', () => {
        expect(stripHtml('')).toBe('')
    })
})
