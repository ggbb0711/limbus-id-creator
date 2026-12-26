import EditPostPage from 'features/post/editPostPage/EditPostPage'

jest.mock('features/post/editPostPage/EditPostPage', () => () => null)

import Page, { metadata } from './page'

describe('edit post page', () => {
    it('renders the edit page for the post key', async () => {
        const element = await Page({ params: Promise.resolve({ postKey: 'slug-k3x9p2wq0z' }) } as never)
        expect(element.type).toBe(EditPostPage)
        expect(element.props).toEqual({ postKey: 'slug-k3x9p2wq0z' })
    })

    it('stays out of search results', () => {
        expect(metadata).toEqual({ title: 'Edit post', robots: { index: false } })
    })
})
