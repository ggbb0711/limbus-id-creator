import { notFound, permanentRedirect } from 'next/navigation'
import { getPost } from 'features/post/api/server/posts'
import { IPost } from 'features/post/types/IPost'
import { loadPostForRoute } from './postRoute'

jest.mock('server-only', () => ({}))
jest.mock('next/navigation', () => ({
    notFound: jest.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
    permanentRedirect: jest.fn((path: string) => { throw new Error(`REDIRECT ${path}`) }),
}))
jest.mock('features/post/api/server/posts', () => ({ getPost: jest.fn() }))

const GUID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301'
const post = (slug = 'lcd-ishmael') => ({ id: GUID, code: 'k3x9p2wq0z', slug }) as IPost

describe('loadPostForRoute', () => {
    beforeEach(() => {
        jest.mocked(getPost).mockReset()
        jest.mocked(notFound).mockClear()
        jest.mocked(permanentRedirect).mockClear()
    })

    it.each([
        ['lcd-ishmael-k3x9p2wq0z', 'lcd-ishmael'],
        ['k3x9p2wq0z', ''],
    ])('returns the post on its canonical url %s', async (key, slug) => {
        const found = post(slug)
        jest.mocked(getPost).mockResolvedValue(found)

        await expect(loadPostForRoute(key)).resolves.toBe(found)
    })

    it.each([
        ['a wrong slug', 'old-name-k3x9p2wq0z'],
        ['a code alone', 'k3x9p2wq0z'],
        ['an old guid link', GUID],
    ])('redirects permanently for %s', async (_, key) => {
        jest.mocked(getPost).mockResolvedValue(post())

        await expect(loadPostForRoute(key)).rejects.toThrow('REDIRECT /post/lcd-ishmael-k3x9p2wq0z')
    })

    it('gives not found for an unknown code', async () => {
        jest.mocked(getPost).mockResolvedValue(null)

        await expect(loadPostForRoute('lcd-ishmael-k3x9p2wq0z')).rejects.toThrow('NEXT_NOT_FOUND')
    })

    it('passes a removed post through for the unavailable page', async () => {
        jest.mocked(getPost).mockResolvedValue({ unavailable: true, code: 'POST_REMOVED' })

        await expect(loadPostForRoute('k3x9p2wq0z')).resolves.toEqual({ unavailable: true, code: 'POST_REMOVED' })
    })
})
