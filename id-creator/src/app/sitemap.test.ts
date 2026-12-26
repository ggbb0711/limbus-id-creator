import { getLatestPostsWithDetails } from 'features/post/api/server/posts'
import { siteUrl } from 'config/siteMetadata'

jest.mock('server-only', () => ({}))
jest.mock('features/post/api/server/posts', () => ({ getLatestPostsWithDetails: jest.fn() }))

import sitemap from './sitemap'

const longDescription = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ')

const post = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    code: 'k3x9p2wq0z',
    slug: id,
    title: id,
    description: '',
    hasCards: false,
    created: '2026-11-20T10:00:00',
    ...overrides,
})

describe('sitemap', () => {
    beforeEach(() => jest.mocked(getLatestPostsWithDetails).mockReset())

    it('lists posts with cards or enough text and leaves out thin posts', async () => {
        jest.mocked(getLatestPostsWithDetails).mockResolvedValue({
            ok: true,
            data: [post('with-cards', { hasCards: true }), post('long-text', { description: longDescription }), post('thin')],
        } as never)

        const urls = (await sitemap()).map(entry => entry.url)

        expect(urls).toContain(`${siteUrl}/post/with-cards-k3x9p2wq0z`)
        expect(urls).toContain(`${siteUrl}/post/long-text-k3x9p2wq0z`)
        expect(urls).not.toContain(`${siteUrl}/post/thin-k3x9p2wq0z`)
    })

    it('still returns static pages and blog articles when the post fetch fails', async () => {
        jest.mocked(getLatestPostsWithDetails).mockResolvedValue({ ok: false, error: new Error('timeout') } as never)

        const urls = (await sitemap()).map(entry => entry.url)

        expect(urls).toContain(`${siteUrl}/`)
        expect(urls).toContain(`${siteUrl}/forum`)
        expect(urls.some(url => url.startsWith(`${siteUrl}/blog/`))).toBe(true)
        expect(urls.some(url => url.startsWith(`${siteUrl}/post/`))).toBe(false)
    })
})
