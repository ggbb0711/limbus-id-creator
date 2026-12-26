import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NewPostPage from './NewPostPage'
import { IPost } from 'features/post/types/IPost'

const mockUpdate = jest.fn()
const mockCreate = jest.fn()
const mockPush = jest.fn()
const mockAlert = jest.fn()
const mockRevalidate = jest.fn()

const mockGetSave = jest.fn()

jest.mock('react-dnd', () => ({ DndProvider: ({ children }: { children: unknown }) => children, useDrag: () => [{}, () => undefined], useDrop: () => [{}, () => undefined] }))
jest.mock('react-dnd-touch-backend', () => ({ TouchBackend: {} }))
jest.mock('hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'author' }, isInitializing: false }) }))
jest.mock('hooks/useAddAlert', () => ({ useAddAlert: () => mockAlert }))
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('features/post/api/server/revalidatePost', () => ({ revalidatePost: (...args: unknown[]) => mockRevalidate(...args) }))
jest.mock('features/post/api/PostApi', () => ({
    useUpdatePostMutation: () => [mockUpdate, { isLoading: false }],
    useCreatePostMutation: () => [mockCreate, { isLoading: false }],
}))
jest.mock('features/post/components/richTextEditor/RichTextEditor', () => ({
    __esModule: true,
    default: ({ value, onChange }: { value: string, onChange: (v: string) => void }) =>
        <textarea aria-label="Description" value={value} onChange={e => onChange(e.target.value)}/>,
}))
jest.mock('features/cardCreator', () => ({
    ...jest.requireActual('features/cardCreator'),
    useLazyGetSaveQuery: () => [(args: unknown) => ({ unwrap: () => mockGetSave(args) })],
    SearchSaveInput: ({ chooseSave }: { chooseSave: (save: { id: string, previewUrl: string }) => void }) =>
        <button type="button" onClick={() => chooseSave({ id: 'picked', previewUrl: 'picked.png' })}>Pick save</button>,
}))

const post = (cards: NonNullable<IPost['slides']>[number]['card'][]) => ({
    id: 'p1', title: 'My post', description: 'Old text', userId: 'author', tags: ['Identity', 'Burn'],
    slides: cards.map(card => ({ pageId: card ? `${card.id}-p1` : null, imageUrl: card ? `${card.id}.png` : '', card })),
    imagesAttach: [], created: '', viewCount: 0, commentCount: 0, userName: '', userIcon: '',
}) as unknown as IPost

const card = (id: string, saveId: string | null = `save-${id}`) =>
    ({ id, type: 'Identity' as const, saveId, snapshot: { name: `Card ${id}`, pages: [{ id: `${id}-p1`, name: 'Cover' }] } })

const slideOrder = () => screen.getAllByRole('img', { name: /^Slide \d/ }).map(img => img.getAttribute('alt'))

const twoCards = () => post([card('c1'), card('c2')])

beforeEach(() => {
    jest.clearAllMocks()
    mockUpdate.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'p1', code: 'k3x9p2wq0z', slug: 'my-post' }) })
})

describe('NewPostPage in edit mode', () => {
    it('shows the title read-only and prefills the form with the same slide picker as a new post', () => {
        render(<NewPostPage post={twoCards()}/>)

        expect(screen.getByRole('heading', { name: 'Edit post' })).toBeInTheDocument()
        const title = screen.getByLabelText('Post Name:')
        expect(title).toHaveValue('My post')
        expect(title).toHaveAttribute('readonly')
        expect(screen.getByLabelText('Description')).toHaveValue('Old text')
        expect(screen.getByText('Tags 1/', { exact: false })).toBeInTheDocument()
        expect(slideOrder()).toEqual(['Slide 1: Card c1, Cover', 'Slide 2: Card c2, Cover'])
        expect(screen.getByRole('button', { name: 'Move slide 1 later' })).toBeEnabled()
    })

    it('offers Update from save only while the save still exists', () => {
        render(<NewPostPage post={post([card('c1', null), card('c2')])}/>)

        expect(screen.queryByRole('button', { name: 'Update Card c1 from its save' })).not.toBeInTheDocument()
        expect(screen.getByText('Save deleted')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Update Card c2 from its save' })).toBeInTheDocument()
    })

    it('loads the latest save pages on update and can undo it', async () => {
        const user = userEvent.setup()
        mockGetSave.mockResolvedValue({ name: 'Card c1 v2', saveInfo: { pages: [{ id: 'c1-p1', name: 'Cover', previewImg: 'new.png' }, { id: 'c1-p2', name: 'Kit', previewImg: 'kit.png' }] } })
        render(<NewPostPage post={twoCards()}/>)

        await user.click(screen.getByRole('button', { name: 'Update Card c1 from its save' }))

        expect(mockGetSave).toHaveBeenCalledWith({ saveId: 'save-c1', saveMode: 'ID' })
        expect(await screen.findByText('Will update from the latest save')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Kit' })).toHaveAttribute('aria-pressed', 'false')
        await user.click(screen.getByRole('button', { name: 'Undo update of Card c1 v2' }))
        expect(screen.queryByRole('button', { name: 'Kit' })).not.toBeInTheDocument()
    })

    it('sends the cards, slides in order, tags and description without a title', async () => {
        const user = userEvent.setup()
        mockGetSave.mockResolvedValue({ name: 'Card c1', saveInfo: { pages: [{ id: 'c1-p1', name: 'Cover', previewImg: 'new.png' }, { id: 'c1-p2', name: 'Kit', previewImg: 'kit.png' }] } })
        render(<NewPostPage post={post([card('c1'), card('c2'), card('c3')])}/>)

        await user.click(screen.getByRole('button', { name: 'Update Card c1 from its save' }))
        await user.click(await screen.findByRole('button', { name: 'Kit' }))
        await user.click(screen.getByRole('button', { name: 'Remove Card c2' }))
        await user.click(screen.getByRole('button', { name: 'Move slide 3 earlier' }))
        await user.clear(screen.getByLabelText('Description'))
        await user.type(screen.getByLabelText('Description'), 'New text')
        await user.click(screen.getByRole('button', { name: 'Save changes' }))

        expect(mockUpdate).toHaveBeenCalledWith({
            id: 'p1',
            body: {
                description: 'New text',
                tags: ['Burn', 'Identity'],
                cards: [{ saveId: 'save-c1', type: 'Identity' }, { cardId: 'c3' }],
                slides: [{ saveId: 'save-c1', pageId: 'c1-p1' }, { saveId: 'save-c1', pageId: 'c1-p2' }, { cardId: 'c3', pageId: 'c3-p1' }],
            },
        })
        expect(mockRevalidate).toHaveBeenCalledWith(expect.objectContaining({ code: 'k3x9p2wq0z' }), 'author')
        expect(mockPush).toHaveBeenCalledWith('/post/my-post-k3x9p2wq0z')
        expect(mockCreate).not.toHaveBeenCalled()
    })

    it('shows the API error and stays on the page', async () => {
        const user = userEvent.setup()
        mockUpdate.mockReturnValue({ unwrap: () => Promise.reject({ status: 409, data: { message: 'Still uploading' } }) })
        render(<NewPostPage post={twoCards()}/>)

        await user.click(screen.getByRole('button', { name: 'Save changes' }))

        expect(mockAlert).toHaveBeenCalledWith('Failure', expect.any(String))
        expect(mockPush).not.toHaveBeenCalled()
    })
})

describe('NewPostPage in create mode', () => {
    it('keeps the editable title and no update buttons', () => {
        render(<NewPostPage/>)

        expect(screen.getByRole('heading', { name: 'Create new post' })).toBeInTheDocument()
        expect(screen.getByLabelText(/Post Name \(Required\)/)).not.toHaveAttribute('readonly')
        expect(screen.queryByRole('button', { name: /from its save/ })).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Post' })).toBeInTheDocument()
    })
})
