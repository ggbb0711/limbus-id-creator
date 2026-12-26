import React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NewPostPage from './NewPostPage'

const mockCreate = jest.fn()
const mockGetSave = jest.fn()
const mockPush = jest.fn()
const mockAlert = jest.fn()

const mockDrops: { drop: (item: { index: number }) => void }[] = []
jest.mock('react-dnd', () => ({
    DndProvider: ({ children }: { children: unknown }) => children,
    useDrag: () => [{ isDragging: false }, () => undefined],
    useDrop: (factory: () => { drop: (item: { index: number }) => void }) => {
        mockDrops.push(factory())
        return [{ isOver: false }, () => undefined]
    },
}))
jest.mock('react-dnd-touch-backend', () => ({ TouchBackend: {} }))
jest.mock('hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'author' }, isInitializing: false }) }))
jest.mock('hooks/useAddAlert', () => ({ useAddAlert: () => mockAlert }))
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('features/post/api/server/revalidatePost', () => ({ revalidatePost: jest.fn() }))
jest.mock('features/post/api/PostApi', () => ({
    useUpdatePostMutation: () => [jest.fn(), { isLoading: false }],
    useCreatePostMutation: () => [mockCreate, { isLoading: false }],
}))
jest.mock('features/post/components/richTextEditor/RichTextEditor', () => ({
    __esModule: true,
    default: () => <textarea aria-label="Description"/>,
}))
jest.mock('features/cardCreator', () => ({
    SearchSaveInput: ({ chooseSave }: { chooseSave: (save: { id: string, previewUrl: string }) => void }) =>
        <button type="button" onClick={() => chooseSave({ id: 'save-b', previewUrl: 'b.png' })}>Pick save</button>,
    useLazyGetSaveQuery: () => [(args: unknown) => ({ unwrap: () => mockGetSave(args) })],
}))

const savedCard = (id: string, name: string, pages: [string, string][]) => ({
    id, name, saveInfo: { pages: pages.map(([pageId, previewImg]) => ({ id: pageId, name: `Page ${pageId}`, previewImg })) },
})
const SAVES: Record<string, ReturnType<typeof savedCard>> = {
    'save-a': savedCard('save-a', 'LCD Ishmael', [['a1', 'a1.png'], ['a2', 'a2.png'], ['a3', '']]),
    'save-b': savedCard('save-b', 'W Ishmael', [['b1', 'b1.png']]),
}
const slideOrder = () => screen.getAllByRole('img', { name: /^Slide \d/ }).map(img => img.getAttribute('alt'))

beforeEach(() => {
    jest.clearAllMocks()
    mockGetSave.mockImplementation(async ({ saveId }: { saveId: string }) => SAVES[saveId])
    mockCreate.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'p1', code: 'k3x9p2wq0z', slug: 'team' }) })
})

describe('NewPostPage when creating', () => {
    it('starts with only the page that was open in the editor', async () => {
        render(<NewPostPage initialSave={{ saveId: 'save-a', type: 'Identity', pageId: 'a2' }}/>)

        await waitFor(() => expect(slideOrder()).toEqual(['Slide 1: LCD Ishmael, Page a2']))
        expect(mockGetSave).toHaveBeenCalledWith({ saveId: 'save-a', saveMode: 'ID' })
        expect(screen.getByRole('button', { name: 'Page a1' })).toHaveAttribute('aria-pressed', 'false')
        expect(screen.getByRole('button', { name: 'Page a3' })).toBeDisabled()
        expect(screen.getByText('Slides 1/16')).toBeInTheDocument()
    })

    it('starts with the first page that has a preview when no page is given', async () => {
        render(<NewPostPage initialSave={{ saveId: 'save-a', type: 'Identity' }}/>)

        await waitFor(() => expect(slideOrder()).toEqual(['Slide 1: LCD Ishmael, Page a1']))
    })

    it('posts the saves with the chosen pages in the slide order', async () => {
        const user = userEvent.setup()
        render(<NewPostPage initialSave={{ saveId: 'save-a', type: 'Identity', pageId: 'a1' }}/>)
        await waitFor(() => expect(slideOrder()).toHaveLength(1))

        await user.click(screen.getByRole('button', { name: 'Page a2' }))
        await user.click(screen.getByRole('button', { name: 'Pick save' }))
        await waitFor(() => expect(slideOrder()).toHaveLength(3))
        await user.click(screen.getByRole('button', { name: 'Page a1' }))
        await user.click(screen.getByRole('button', { name: 'Move slide 2 earlier' }))
        expect(slideOrder()).toEqual(['Slide 1: W Ishmael, Page b1', 'Slide 2: LCD Ishmael, Page a2'])

        await user.type(screen.getByLabelText(/Post Name/), 'Team')
        await user.click(screen.getByRole('button', { name: 'Post' }))

        await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({
            title: 'Team',
            cards: [{ saveId: 'save-a', type: 'Identity' }, { saveId: 'save-b', type: 'Identity' }],
            slides: [{ saveId: 'save-b', pageId: 'b1' }, { saveId: 'save-a', pageId: 'a2' }],
        })))
        expect(mockPush).toHaveBeenCalledWith('/post/team-k3x9p2wq0z')
    })

    it('moves a dragged slide to where it is dropped', async () => {
        const user = userEvent.setup()
        render(<NewPostPage initialSave={{ saveId: 'save-a', type: 'Identity' }}/>)
        await waitFor(() => expect(slideOrder()).toHaveLength(1))
        await user.click(screen.getByRole('button', { name: 'Page a2' }))

        act(() => mockDrops[mockDrops.length - 2].drop({ index: 1 }))

        expect(slideOrder()).toEqual(['Slide 1: LCD Ishmael, Page a2', 'Slide 2: LCD Ishmael, Page a1'])
    })

    it('keeps the last shown page of a save', async () => {
        render(<NewPostPage initialSave={{ saveId: 'save-b', type: 'Identity' }}/>)

        await waitFor(() => expect(screen.getByRole('button', { name: 'Page b1' })).toBeDisabled())
        expect(screen.getByRole('button', { name: 'Page b1' })).toHaveAttribute('aria-pressed', 'true')
    })
})
