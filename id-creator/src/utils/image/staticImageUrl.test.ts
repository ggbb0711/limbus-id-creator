const mockEnv = { assetUrl: '' }
jest.mock('config/env.client', () => ({ clientEnv: mockEnv }))

const uploaded = 'https://bucket.s3.us-east-1.amazonaws.com/img/a.webp'

async function load(assetUrl: string): Promise<typeof import('./staticImageUrl')> {
    mockEnv.assetUrl = assetUrl
    let loaded: typeof import('./staticImageUrl') | undefined
    await jest.isolateModulesAsync(async () => { loaded = await import('./staticImageUrl') })
    return loaded!
}

describe('staticImageUrl', () => {
    it('serves static images from the asset host', async () => {
        const { staticImageUrl } = await load('https://assets.test/')
        expect(staticImageUrl('/Images/status-effect/Burn.webp')).toBe('https://assets.test/Images/status-effect/Burn.webp')
    })

    it.each([uploaded, 'data:image/webp;base64,AAAA', 'blob:http://localhost/1', '', '/icons/x.png'])('leaves %p unchanged', async src => {
        const { staticImageUrl } = await load('https://assets.test')
        expect(staticImageUrl(src)).toBe(src)
    })

    it('keeps local paths when no asset host is set', async () => {
        const { staticImageUrl, staticImageHtml } = await load('')
        expect(staticImageUrl('/Images/Coin.webp')).toBe('/Images/Coin.webp')
        expect(staticImageHtml('<img src="/Images/Coin.webp">')).toBe('<img src="/Images/Coin.webp">')
    })
})

describe('storedStaticImagePath', () => {
    it('turns an asset host url back into the stored path', async () => {
        const { storedStaticImagePath } = await load('https://assets.test')
        expect(storedStaticImagePath('https://assets.test/Images/Coin.webp')).toBe('/Images/Coin.webp')
    })

    it.each([uploaded, '/Images/Coin.webp'])('leaves %p unchanged', async src => {
        const { storedStaticImagePath } = await load('https://assets.test')
        expect(storedStaticImagePath(src)).toBe(src)
    })
})

describe('staticImageHtml', () => {
    it('points static image sources in html at the asset host', async () => {
        const { staticImageHtml } = await load('https://assets.test')
        const html = `<img class='status-icon' src='/Images/a.webp' alt=''><img src="/Images/b.webp"><img src="${uploaded}">`
        expect(staticImageHtml(html)).toBe(`<img class='status-icon' src='https://assets.test/Images/a.webp' alt=''><img src="https://assets.test/Images/b.webp"><img src="${uploaded}">`)
    })

    it('leaves text that only mentions the path alone', async () => {
        const { staticImageHtml } = await load('https://assets.test')
        expect(staticImageHtml('<p>see /Images/a.webp</p>')).toBe('<p>see /Images/a.webp</p>')
    })
})
