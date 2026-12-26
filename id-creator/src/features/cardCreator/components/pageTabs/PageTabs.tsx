'use client'
import React, { KeyboardEvent, ReactElement, useState } from "react"
import { createPortal } from "react-dom"
import { useDrag, useDrop } from "react-dnd"
import "./PageTabs.css"
import AddIcon from "assets/icons/AddIcon"
import ArrowDownIcon from "assets/icons/ArrowDownIcon"
import DeleteIcon from "assets/icons/DeleteIcon"
import EditIcon from "assets/icons/EditIcon"
import ConfirmDialog from "components/ui/confirmDialog/ConfirmDialog"
import DropdownMenu, { dropdownMenuParts as Menu } from "components/ui/dropdownMenu/DropdownMenu"
import { DndItemType, MAX_PAGES, PAGE_NAME_MAX_LENGTH } from "features/cardCreator/constants"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { useCardSelector } from "features/cardCreator/hooks/useCardInfo"
import { ICardPage } from "features/cardCreator/types/ICardPage"
import { useAppDispatch, useAppSelector } from "stores/AppStore"

interface PageTabDragItem {
    pageId: string
}

function RenameInput({ name, onDone }: { name: string, onDone: (name: string | null) => void }): ReactElement {
    const [draft, setDraft] = useState(name)
    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") onDone(draft)
        if (event.key === "Escape") onDone(null)
    }
    return <input className="page-tab-rename" aria-label="Page name" autoFocus maxLength={PAGE_NAME_MAX_LENGTH} value={draft}
        onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} onBlur={() => onDone(draft)}/>
}

interface PageTabProps {
    page: ICardPage
    position: number
    count: number
    isOpen: boolean
    onSelect: () => void
    onRename: (name: string) => void
    onMove: (fromId: string, toId: string) => void
    onRequestDelete: () => void
    neighbourIds: { before?: string, after?: string }
}

function PageTab({ page, position, count, isOpen, onSelect, onRename, onMove, onRequestDelete, neighbourIds }: PageTabProps): ReactElement {
    const [renaming, setRenaming] = useState(false)
    const [{ isDragging }, drag] = useDrag(() => ({
        type: DndItemType.PageTab,
        item: { pageId: page.id },
        collect: monitor => ({ isDragging: monitor.isDragging() }),
    }), [page.id])
    const [{ isOver }, drop] = useDrop(() => ({
        accept: DndItemType.PageTab,
        drop: (item: PageTabDragItem) => onMove(item.pageId, page.id),
        collect: monitor => ({ isOver: monitor.isOver() && monitor.getItem<PageTabDragItem>()?.pageId !== page.id }),
    }), [onMove, page.id])

    function finishRename(name: string | null) {
        setRenaming(false)
        if (name !== null) onRename(name)
    }

    return <li ref={node => { drag(drop(node)) }} role="presentation"
        className={`page-tab ${isOpen ? "open" : ""} ${isDragging ? "dragging" : ""} ${isOver ? "drop-target" : ""}`}>
        {renaming
            ? <RenameInput name={page.name} onDone={finishRename}/>
            : <button type="button" role="tab" aria-selected={isOpen} className="page-tab-name" title={`${page.name}, page ${position + 1} of ${count}`}
                onClick={onSelect} onDoubleClick={() => setRenaming(true)}>{page.name}</button>}
        {isOpen && !renaming && <DropdownMenu trigger={<button type="button" className="page-tab-menu" aria-label={`${page.name} options`}><ArrowDownIcon/></button>}>
            <Menu.Item onSelect={() => setRenaming(true)}><EditIcon/>Rename</Menu.Item>
            <Menu.Item disabled={!neighbourIds.before} onSelect={() => neighbourIds.before && onMove(page.id, neighbourIds.before)}>Move left</Menu.Item>
            <Menu.Item disabled={!neighbourIds.after} onSelect={() => neighbourIds.after && onMove(page.id, neighbourIds.after)}>Move right</Menu.Item>
            <Menu.Separator/>
            <Menu.Item danger disabled={count <= 1} onSelect={onRequestDelete}><DeleteIcon/>Delete page</Menu.Item>
        </DropdownMenu>}
    </li>
}

export default function PageTabs({ readOnly = false }: { readOnly?: boolean }): ReactElement {
    const dispatch = useAppDispatch()
    const editor = useCardEditor()
    const { addPage, deletePage, renamePage, movePage, selectPage } = editor.pageActions
    const pages = useCardSelector(info => info.pages)
    const openPage = useAppSelector(editor.selectOpenPage)
    const [deleting, setDeleting] = useState<ICardPage | null>(null)
    const isFull = pages.length >= MAX_PAGES

    if (readOnly) return <div className="page-tabs">
        <ul className="page-tab-list" role="tablist" aria-label="Pages">
            {pages.map((page, i) => <li key={page.id} role="presentation" className={`page-tab ${page.id === openPage.id ? "open" : ""}`}>
                <button type="button" role="tab" aria-selected={page.id === openPage.id} className="page-tab-name" title={`${page.name}, page ${i + 1} of ${pages.length}`}
                    onClick={() => dispatch(selectPage(page.id))}>{page.name}</button>
            </li>)}
        </ul>
    </div>

    return <div className="page-tabs">
        <ul className="page-tab-list" role="tablist" aria-label="Pages">
            {pages.map((page, i) => <PageTab key={page.id} page={page} position={i} count={pages.length} isOpen={page.id === openPage.id}
                onSelect={() => dispatch(selectPage(page.id))}
                onRename={name => dispatch(renamePage({ pageId: page.id, name }))}
                onMove={(fromId, toId) => { if (fromId !== toId) dispatch(movePage({ fromId, toId })) }}
                onRequestDelete={() => setDeleting(page)}
                neighbourIds={{ before: pages[i - 1]?.id, after: pages[i + 1]?.id }}/>)}
        </ul>
        <button type="button" className="page-tab-add" disabled={isFull} aria-label="Add page"
            title={isFull ? `A card can have at most ${MAX_PAGES} pages` : "Add page"} onClick={() => dispatch(addPage())}>
            <AddIcon/>
        </button>
        <span className="page-tab-count">{pages.length} / {MAX_PAGES} pages</span>
        {deleting && createPortal(<ConfirmDialog message={`Delete "${deleting.name}"?`}
            details={["Its layout and skill order will be lost. The skills stay on the other pages."]}
            onConfirm={() => { dispatch(deletePage(deleting.id)); setDeleting(null) }}
            onCancel={() => setDeleting(null)}/>, document.body)}
    </div>
}
