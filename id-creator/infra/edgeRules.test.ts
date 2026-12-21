import { buildViewerRequestRules } from './edgeRules'

interface EdgeRequest { uri: string }
interface EdgeResponse {
    statusCode: number
    headers: Record<string, { value: string }>
    body?: { data: string }
}

const ASSET_URL = 'https://assets.example.com'
const NOT_FOUND_HTML = '<h1>"Not found" `${1}`</h1>'

function run(uri: string, assetUrl = ASSET_URL): EdgeResponse | undefined {
    const code = buildViewerRequestRules({ assetUrl, notFoundHtml: NOT_FOUND_HTML })
    const handler = new Function('event', code) as (event: { request: EdgeRequest }) => EdgeResponse | undefined
    return handler({ request: { uri } })
}

describe('buildViewerRequestRules', () => {
    it.each([
        '/wp-admin', '/wp-admin/setup.php', '/wp-content/x', '/wp-includes/x', '/wp-json/v2', '/wp-login.php', '/xmlrpc.php',
        '/.env', '/.git/config', '/phpmyadmin/index.php', '/vendor/x', '/cgi-bin/x',
    ])('answers the scanner probe %s with the 404 page', uri => {
        const response = run(uri)
        expect(response?.statusCode).toBe(404)
        expect(response?.body?.data).toBe(NOT_FOUND_HTML)
    })

    it.each([
        ['/Images/skills/a%20b.webp', `${ASSET_URL}/Images/skills/a%20b.webp`],
        ['/creator/Images/a.webp', `${ASSET_URL}/Images/a.webp`],
    ])('redirects %s to the asset host', (uri, location) => {
        const response = run(uri)
        expect(response?.statusCode).toBe(301)
        expect(response?.headers.location.value).toBe(location)
    })

    it('serves images from the site when no asset host is set', () => {
        expect(run('/Images/a.webp', '')).toBeUndefined()
    })

    it.each([
        '/', '/forum', '/post/1', '/user/1', '/blog/card-creator-guide', '/creator/identity', '/icons/a.webp', '/_next/static/a.js',
        '/API/Post', '/vendors', '/wp-administrator', '/Imagesque',
    ])('lets %s through', uri => {
        expect(run(uri)).toBeUndefined()
    })
})
