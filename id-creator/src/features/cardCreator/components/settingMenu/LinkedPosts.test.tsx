import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import LinkedPosts, { linkedPostsTitle } from './LinkedPosts'

const posts = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, title: `Post ${i}`, code: `code00000${i}`, slug: `post-${i}` }))

describe('LinkedPosts', () => {
    it('renders nothing without posts', () => {
        const { container } = render(<LinkedPosts posts={[]} saveName="My save"/>)
        expect(container).toBeEmptyDOMElement()
    })

    it('starts collapsed with the post count as the header', () => {
        render(<LinkedPosts posts={posts} saveName="My save"/>)
        const header = screen.getByRole('button', { name: 'Posted in 6 posts' })
        expect(header).toHaveAttribute('aria-expanded', 'false')
        expect(document.getElementById(header.getAttribute('aria-controls')!)).toHaveAttribute('inert')
    })

    it('expands to a labelled, focusable scroll list linking every post', () => {
        render(<LinkedPosts posts={posts} saveName="My save"/>)
        const header = screen.getByRole('button', { name: 'Posted in 6 posts' })

        fireEvent.click(header)

        expect(header).toHaveAttribute('aria-expanded', 'true')
        const list = screen.getByRole('list', { name: 'Posts using My save' })
        expect(list).toHaveClass('save-cloud-posted-in-list')
        expect(list).toHaveAttribute('tabindex', '0')
        const links = screen.getAllByRole('link', { name: /^Post \d$/ })
        expect(links).toHaveLength(6)
        expect(links[5]).toHaveAttribute('href', '/post/post-5-code000005')
    })

    it('links each post to its edit page to update it', () => {
        render(<LinkedPosts posts={posts} saveName="My save"/>)
        fireEvent.click(screen.getByRole('button', { name: 'Posted in 6 posts' }))

        const updates = screen.getAllByRole('link', { name: /^Update post / })
        expect(updates).toHaveLength(6)
        expect(screen.getByRole('link', { name: 'Update post Post 2' })).toHaveAttribute('href', '/post/post-2-code000002/edit')
    })

    it('uses the singular for one post', () => {
        expect(linkedPostsTitle(1)).toBe('Posted in 1 post')
        expect(linkedPostsTitle(3)).toBe('Posted in 3 posts')
    })
})
