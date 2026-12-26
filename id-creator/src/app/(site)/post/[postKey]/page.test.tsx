import { notFound } from 'next/navigation'
import { getLatestPostsExcluding, getPost, getPostsByUser } from 'features/post/api/server/posts'

jest.mock('server-only', () => ({}))
jest.mock('next/navigation', () => ({
    notFound: jest.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
    permanentRedirect: jest.fn((path: string) => { throw new Error(`REDIRECT ${path}`) }),
}))
jest.mock('features/post/api/server/posts', () => ({
    getPost: jest.fn(),
    getPostsByUser: jest.fn(),
    getLatestPostsExcluding: jest.fn(),
}))
jest.mock('features/post/api/server/comments', () => ({ getFirstComments: jest.fn() }))
jest.mock('features/post/postPage/PostPage', () => () => null)
jest.mock('features/post/components/postSidebar/PostSidebar', () => () => null)

import { ReactElement } from 'react'
import UnavailablePage from 'components/unavailablePage/UnavailablePage'
import { getFirstComments } from 'features/post/api/server/comments'
import PostPage from 'features/post/postPage/PostPage'
import Page, { generateMetadata, generateStaticParams, revalidate } from './page'

const params = (postKey: string) => ({ params: Promise.resolve({ postKey }) }) as never

describe('post page', () => {
    beforeEach(() => {
        jest.mocked(getPost).mockReset()
        jest.mocked(notFound).mockClear()
    })

    it('is rendered on demand and cached', () => {
        expect(generateStaticParams()).toEqual([])
        expect(revalidate).toBe(3600)
    })

    it('calls notFound for a missing post', async () => {
        jest.mocked(getPost).mockResolvedValue(null)
        await expect(Page(params('missing000'))).rejects.toThrow('NEXT_NOT_FOUND')
        expect(notFound).toHaveBeenCalled()
    })

    it('titles a missing post as not found', async () => {
        jest.mocked(getPost).mockResolvedValue(null)
        await expect(generateMetadata(params('missing000'))).resolves.toEqual({ title: 'Post not found' })
    })

    it('renders the unavailable page for POST_REMOVED', async () => {
        jest.mocked(getPost).mockResolvedValue({ unavailable: true, code: 'POST_REMOVED' })
        const element = await Page(params('gone000000'))
        expect(element.type).toBe(UnavailablePage)
        expect(element.props).toEqual({ code: 'POST_REMOVED' })
        expect(notFound).not.toHaveBeenCalled()
    })

    it('titles POST_REMOVED as Post removed and keeps it out of search', async () => {
        jest.mocked(getPost).mockResolvedValue({ unavailable: true, code: 'POST_REMOVED' })
        await expect(generateMetadata(params('gone000000'))).resolves.toEqual({ title: 'Post removed', robots: { index: false } })
    })

    it('renders the unavailable page for POST_AUTHOR_BANNED', async () => {
        jest.mocked(getPost).mockResolvedValue({ unavailable: true, code: 'POST_AUTHOR_BANNED' })
        const element = await Page(params('gone000000'))
        expect(element.type).toBe(UnavailablePage)
        expect(element.props).toEqual({ code: 'POST_AUTHOR_BANNED' })
        expect(notFound).not.toHaveBeenCalled()
    })

    it('titles POST_AUTHOR_BANNED as Post unavailable and keeps it out of search', async () => {
        jest.mocked(getPost).mockResolvedValue({ unavailable: true, code: 'POST_AUTHOR_BANNED' })
        await expect(generateMetadata(params('gone000000'))).resolves.toEqual({ title: 'Post unavailable', robots: { index: false } })
    })

    it('fills the sidebar with the latest posts that are neither the author posts nor the current post, without waiting on the author posts', async () => {
        const post = { id: 'p0', code: 'k3x9p2wq0z', slug: 'p0', userId: 'u1', userName: 'A', description: '', hasCards: true }
        const list = (ids: string[]) => ({ ok: true, data: { list: ids.map(id => ({ id })) } })
        let resolveAuthor: (value: unknown) => void = () => {}
        jest.mocked(getPost).mockResolvedValue(post as never)
        jest.mocked(getFirstComments).mockResolvedValue({} as never)
        jest.mocked(getPostsByUser).mockReturnValue(new Promise(resolve => { resolveAuthor = resolve }) as never)
        jest.mocked(getLatestPostsExcluding).mockResolvedValue(list(['a1', 'l1', 'a2', 'l2', 'l3', 'l4', 'l5']) as never)

        const pending = Page(params('p0-k3x9p2wq0z'))
        await new Promise(resolve => setTimeout(resolve, 0))
        expect(getLatestPostsExcluding).toHaveBeenCalledWith(expect.any(Number), ['p0'], expect.anything())
        resolveAuthor(list(['a1', 'a2']))

        const element = await pending
        const children = (element.props as { children: ReactElement[] }).children
        const postPage = children.find(child => child?.type === PostPage) as ReactElement<{ sidebar: ReactElement<{ latestPosts: { id: string }[] }> }>
        expect(postPage.props.sidebar.props.latestPosts.map(p => p.id)).toEqual(['l1', 'l2', 'l3', 'l4'])
    })
})
