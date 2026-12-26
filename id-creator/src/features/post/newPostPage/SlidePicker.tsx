'use client'
import React, { ReactElement } from "react"
import { DndProvider, useDrag, useDrop } from "react-dnd"
import { TouchBackend } from "react-dnd-touch-backend"
import CloseIcon from "assets/icons/CloseIcon"
import IconButton from "components/ui/iconButton/IconButton"
import { PickedSave, SlideLimits, SlidePick, canRefreshSave, hasSlide, moveSlide, slideCountOf, toggleSlide, unpickSave } from "features/post/utils/newPost"

const SLIDE_DRAG = "PostSlide"

const Chevron = ({ d }: { d: string }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={d}/></svg>
const TOUCH_DRAG_DELAY_MS = 200

interface SlidePickerProps {
    pick: SlidePick
    limits: SlideLimits
    onChange: (change: (pick: SlidePick) => SlidePick) => void
    onRefresh?: (key: string) => void
    onUndoRefresh?: (key: string) => void
}

function pageChipState(pick: SlidePick, save: PickedSave, pageId: string, previewUrl: string, maxSlides: number) {
    const shown = hasSlide(pick, save.key, pageId)
    if (!previewUrl) return { shown, disabled: true, hint: "No preview yet. Save the card again in the editor." }
    if (shown && slideCountOf(pick, save.key) <= 1) return { shown, disabled: true, hint: "A save shows at least one page" }
    if (!shown && pick.slides.length >= maxSlides) return { shown, disabled: true, hint: `A post holds at most ${maxSlides} slides` }
    return { shown, disabled: false, hint: undefined }
}

function SaveRow({ save, pick, limits, onChange, onRefresh, onUndoRefresh }: { save: PickedSave } & SlidePickerProps): ReactElement {
    const shownCount = slideCountOf(pick, save.key)
    const cover = save.pages.find(page => hasSlide(pick, save.key, page.id))?.previewUrl
    return <li className="slide-picker-save">
        {cover ? <img className="slide-picker-save-img" src={cover} alt=""/> : <div className="slide-picker-save-img"/>}
        <div className="slide-picker-save-name">
            <span>{save.name}</span>
            <span className="post-input-hint">{save.type} · {shownCount} of {save.pages.length} pages shown</span>
            {save.original && <span className="slide-picker-save-status">Will update from the latest save</span>}
            {save.cardId && save.saveId === null && <span className="slide-picker-save-status muted">Save deleted</span>}
            {onRefresh && canRefreshSave(save) && <button type="button" className="main-button slide-picker-save-action"
                aria-label={`Update ${save.name} from its save`} title="Copy the current version of this save" onClick={() => onRefresh(save.key)}>Update from save</button>}
            {onUndoRefresh && save.original && <button type="button" className="main-button slide-picker-save-action"
                aria-label={`Undo update of ${save.name}`} onClick={() => onUndoRefresh(save.key)}>Undo</button>}
        </div>
        <div className="slide-picker-pages" role="group" aria-label={`Pages of ${save.name}`}>
            {save.pages.map(page => {
                const chip = pageChipState(pick, save, page.id, page.previewUrl, limits.maxSlides)
                return <button key={page.id} type="button" className={`slide-picker-page ${chip.shown ? "shown" : ""}`}
                    aria-pressed={chip.shown} disabled={chip.disabled} title={chip.hint}
                    onClick={() => onChange(current => toggleSlide(current, save.key, page.id, limits.maxSlides))}>
                    {page.name}
                </button>
            })}
        </div>
        <IconButton className="slide-picker-remove" label={`Remove ${save.name}`} onClick={() => onChange(current => unpickSave(current, save.key))}>
            <CloseIcon/>
        </IconButton>
    </li>
}

interface SlideCardProps {
    index: number
    count: number
    imageUrl: string
    saveName: string
    pageName: string
    onMove: (from: number, to: number) => void
}

function SlideCard({ index, count, imageUrl, saveName, pageName, onMove }: SlideCardProps): ReactElement {
    const [{ isDragging }, drag] = useDrag(() => ({
        type: SLIDE_DRAG,
        item: { index },
        collect: monitor => ({ isDragging: monitor.isDragging() }),
    }), [index])
    const [{ isOver }, drop] = useDrop(() => ({
        accept: SLIDE_DRAG,
        drop: (item: { index: number }) => onMove(item.index, index),
        collect: monitor => ({ isOver: monitor.isOver() && monitor.getItem<{ index: number }>()?.index !== index }),
    }), [index, onMove])
    const number = index + 1
    return <li ref={node => { drag(drop(node)) }} className={`slide-picker-slide ${isDragging ? "dragging" : ""} ${isOver ? "drop-target" : ""}`}>
        <div className="slide-picker-slide-img-container">
            <img className="slide-picker-slide-img" src={imageUrl} alt={`Slide ${number}: ${saveName}, ${pageName}`} draggable={false}/>
            <span className="slide-picker-slide-number" aria-hidden="true">{number}</span>
        </div>
        <span className="slide-picker-slide-save">{saveName}</span>
        <span className="post-input-hint">{pageName}</span>
        <div className="slide-picker-slide-buttons">
            <button type="button" className="main-button" aria-label={`Move slide ${number} earlier`} disabled={index === 0} onClick={() => onMove(index, index - 1)}><Chevron d="M15 6l-6 6 6 6"/></button>
            <button type="button" className="main-button" aria-label={`Move slide ${number} later`} disabled={index === count - 1} onClick={() => onMove(index, index + 1)}><Chevron d="M9 6l6 6-6 6"/></button>
        </div>
    </li>
}

export default function SlidePicker({ pick, limits, onChange, onRefresh, onUndoRefresh }: SlidePickerProps): ReactElement {
    const saves = new Map(pick.saves.map(save => [save.key, save]))
    const move = (from: number, to: number) => onChange(current => moveSlide(current, from, to))
    return <div className="slide-picker">
        <div className="slide-picker-counters" aria-live="polite">
            <span>Saves {pick.saves.length}/{limits.maxImages}</span>
            <span>Slides {pick.slides.length}/{limits.maxSlides}</span>
        </div>
        {pick.saves.length > 0 && <>
            <ul className="slide-picker-saves" aria-label="Saves and pages">
                {pick.saves.map(save => <SaveRow key={save.key} save={save} pick={pick} limits={limits} onChange={onChange} onRefresh={onRefresh} onUndoRefresh={onUndoRefresh}/>)}
            </ul>
            <p className="slide-picker-heading">Slide order</p>
            <p className="post-input-hint">Drag a slide, or use its arrows. Slides of different saves can mix.</p>
            <DndProvider backend={TouchBackend} options={{ enableMouseEvents: true, delayTouchStart: TOUCH_DRAG_DELAY_MS }}>
                <ol className="slide-picker-slides" aria-label="Slide order">
                    {pick.slides.map((slide, index) => {
                        const save = saves.get(slide.key)
                        const page = save?.pages.find(candidate => candidate.id === slide.pageId)
                        if (!save || !page) return null
                        return <SlideCard key={`${slide.key}-${slide.pageId}`} index={index} count={pick.slides.length}
                            imageUrl={page.previewUrl} saveName={save.name} pageName={page.name} onMove={move}/>
                    })}
                </ol>
            </DndProvider>
        </>}
    </div>
}
