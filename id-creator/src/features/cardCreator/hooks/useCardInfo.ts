import { CardInfo } from "features/cardCreator/types/CardInfo"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { ICardPage, PageSetting } from "features/cardCreator/types/ICardPage"
import { useAppDispatch, useAppSelector } from "stores/AppStore"

export function useCardActions() {
    return useCardEditor().skillActions
}

export function useCardSelector<R>(select: (info: CardInfo) => R, equalityFn?: (a: R, b: R) => boolean): R {
    const editor = useCardEditor()
    return useAppSelector(state => select(editor.selectInfo(state)), equalityFn)
}

export function useOpenPage(): [ICardPage, <K extends PageSetting>(setting: K, value: ICardPage[K]) => void] {
    const editor = useCardEditor()
    const dispatch = useAppDispatch()
    const page = useAppSelector(editor.selectOpenPage)
    return [page, (setting, value) => dispatch(editor.pageActions.updatePage(setting, value))]
}
