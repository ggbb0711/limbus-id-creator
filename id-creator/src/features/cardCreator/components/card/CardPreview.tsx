import React, { Dispatch, ForwardedRef, ReactElement, ReactNode, SetStateAction, RefObject, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import './styles/Card.css'
import SkillDetailContainer from "./components/skillDetailContainer/SkillDetailContainer";
import CardZoomShell from "./components/cardZoomShell/CardZoomShell";
import { useAppSelector } from "stores/AppStore";
import { useSkillActions } from "features/cardCreator/hooks/useSkillActions";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { CardInfo } from "features/cardCreator/types/CardInfo";
import { CardView, findPage, viewPage } from "features/cardCreator/utils/card/pages";
import { createThumbnail } from "features/cardCreator/utils/save/prepareCloudSave";
import { staticImageUrl } from "utils/image/staticImageUrl";

const CardPage = forwardRef<HTMLDivElement, { info: CardView<CardInfo>, skills: ReactNode }>(({ info, skills }, ref): ReactElement => {
    const { PreviewBody } = useCardEditor()
    const isVertical = info.cardLayout === "Vertical"
    const sizeStyle = isVertical ? { width: info.cardWidth } : { height: info.cardHeight }
    return <div className={`Card ${isVertical ? "vertical" : "horizontal"}`} style={sizeStyle} ref={ref}>
        {!isVertical && info.sinnerIcon && <img className="sinner-icon-background" src={staticImageUrl(info.sinnerIcon)} alt="" />}
        <div className="Card-container">
            <PreviewBody info={info} skills={skills}/>
        </div>
    </div>
})

CardPage.displayName = "CardPage"

const shortSkillIds = (view: CardView<CardInfo>): ReadonlySet<string> =>
    new Set(view.page.skills.filter(skill => skill.shortened).map(skill => skill.skillId))

interface CardPreviewProps {
    changeActiveTab: Dispatch<SetStateAction<number>>
    readOnly?: boolean
}

const CardPreview = forwardRef<HTMLDivElement, CardPreviewProps>(({ changeActiveTab, readOnly = false }, ref): ReactElement => {
    const editor = useCardEditor()
    const info = useAppSelector(editor.selectPageView)
    const [isDragging, setIsDragging] = useState(false)
    const skillActions = useSkillActions()

    const shortened = useMemo(() => shortSkillIds(info), [info])
    const selectSkill = (skillId: string) => changeActiveTab(info.skillDetails.findIndex(skill => skill.inputId === skillId))
    const skills = <SkillDetailContainer skillActions={skillActions} skillDetails={info.pageSkills} shortened={shortened} preview={info.page.isPreview} readOnly={readOnly} draggingHandler={setIsDragging} selectSkill={selectSkill} layout={info.cardLayout} cardHeight={info.cardHeight}/>

    return (
        <CardZoomShell isDragging={isDragging}>
            <CardPage ref={ref} info={info} skills={skills}/>
        </CardZoomShell>
    )
})

CardPreview.displayName = "CardPreview"

type PageRenderer<R> = (ref: RefObject<HTMLDivElement | null>, label: string) => Promise<R>

export interface PageCaptureHandle {
    capture(pageId: string): Promise<Blob>
    render<R>(pageId: string, renderer: PageRenderer<R>): Promise<R>
}

interface CaptureRequest {
    pageId: string
    renderer: PageRenderer<unknown>
    resolve: (result: unknown) => void
    reject: (error: unknown) => void
}

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
const noop = () => {}

function PageCaptureHostInner(_: object, handle: ForwardedRef<PageCaptureHandle>): ReactElement | null {
    const editor = useCardEditor()
    const info = useAppSelector(editor.selectInfo)
    const skillActions = useSkillActions()
    const [request, setRequest] = useState<CaptureRequest | null>(null)
    const ref = useRef<HTMLDivElement>(null)
    const label = useRef("")
    const view = request && viewPage<CardInfo>(info, findPage(info, request.pageId))
    label.current = view ? `Card preview: ${view.page.name}` : ""

    useImperativeHandle(handle, () => {
        const render = <R,>(pageId: string, renderer: PageRenderer<R>) =>
            new Promise<R>((resolve, reject) => setRequest({ pageId, renderer, resolve: result => resolve(result as R), reject }))
        return { render, capture: pageId => render(pageId, createThumbnail) }
    }, [])

    useEffect(() => {
        if (!request) return
        let cancelled = false
        void (async () => {
            try {
                await nextFrame()
                await nextFrame()
                request.resolve(await request.renderer(ref, label.current))
            } catch (error) {
                request.reject(error)
            } finally {
                if (!cancelled) setRequest(current => current === request ? null : current)
            }
        })()
        return () => { cancelled = true }
    }, [request])

    if (!view) return null
    return <div className="page-capture-host" aria-hidden="true">
        <CardPage ref={ref} info={view}
            skills={<SkillDetailContainer skillActions={skillActions} skillDetails={view.pageSkills} shortened={shortSkillIds(view)} preview={view.page.isPreview} draggingHandler={noop} selectSkill={noop} layout={view.cardLayout} cardHeight={view.cardHeight}/>}/>
    </div>
}

export const PageCaptureHost = forwardRef(PageCaptureHostInner)

export default CardPreview
