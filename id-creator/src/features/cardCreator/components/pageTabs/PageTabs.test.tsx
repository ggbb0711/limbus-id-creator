import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { MAX_PAGES } from 'features/cardCreator/constants'
import PageTabs from './PageTabs'

interface DropSpec { drop: (item: { pageId: string }) => void }
const mockDropSpecs: DropSpec[] = []

jest.mock('react-dnd', () => ({
    useDrag: () => [{ isDragging: false }, (node: unknown) => node],
    useDrop: (factory: () => DropSpec) => {
        mockDropSpecs.push(factory())
        return [{ isOver: false }, (node: unknown) => node]
    },
}))

function setup() {
    const store = makeStore()
    render(<Provider store={store}>
        <CardEditorContext.Provider value={idEditor}>
            <PageTabs/>
        </CardEditorContext.Provider>
    </Provider>)
    const pages = () => idEditor.selectInfo(store.getState()).pages
    const openId = () => idEditor.selectOpenPage(store.getState()).id
    return { store, pages, openId }
}

describe('PageTabs', () => {
    beforeEach(() => { mockDropSpecs.length = 0 })

    it('adds a page after the open one, opens it, and stops at the page limit', () => {
        const { pages, openId } = setup()
        const add = screen.getByRole('button', { name: 'Add page' })
        fireEvent.click(add)
        expect(pages().map(page => page.name)).toEqual(['Page 1', 'Page 2'])
        expect(openId()).toBe(pages()[1].id)
        for (let i = 2; i < MAX_PAGES; i++) fireEvent.click(add)
        expect(pages()).toHaveLength(MAX_PAGES)
        expect(add).toBeDisabled()
    })

    it('switches the open page on click', () => {
        const { pages, openId } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Add page' }))
        fireEvent.click(screen.getByRole('tab', { name: 'Page 1' }))
        expect(openId()).toBe(pages()[0].id)
        expect(screen.getByRole('tab', { name: 'Page 1' })).toHaveAttribute('aria-selected', 'true')
    })

    it('renames a page on double click and cancels with escape', () => {
        const { pages } = setup()
        fireEvent.doubleClick(screen.getByRole('tab', { name: 'Page 1' }))
        const input = screen.getByRole('textbox', { name: 'Page name' })
        fireEvent.change(input, { target: { value: 'Cover' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        expect(pages()[0].name).toBe('Cover')
        fireEvent.doubleClick(screen.getByRole('tab', { name: 'Cover' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Page name' }), { target: { value: 'Other' } })
        fireEvent.keyDown(screen.getByRole('textbox', { name: 'Page name' }), { key: 'Escape' })
        expect(pages()[0].name).toBe('Cover')
    })

    it('reorders pages by dropping one tab on another', () => {
        const { pages } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Add page' }))
        const [first, second] = pages()
        act(() => mockDropSpecs[mockDropSpecs.length - 2].drop({ pageId: second.id }))
        expect(pages().map(page => page.id)).toEqual([second.id, first.id])
    })

    it('deletes the open page only after confirming, and cannot delete the last page', async () => {
        const { pages } = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Add page' }))
        await userEvent.click(screen.getByRole('button', { name: 'Page 2 options' }))
        await userEvent.click(screen.getByRole('menuitem', { name: 'Delete page' }))
        expect(pages()).toHaveLength(2)
        await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
        expect(pages().map(page => page.name)).toEqual(['Page 1'])
        await userEvent.click(screen.getByRole('button', { name: 'Page 1 options' }))
        expect(screen.getByRole('menuitem', { name: 'Delete page' })).toHaveAttribute('aria-disabled', 'true')
    })
})
