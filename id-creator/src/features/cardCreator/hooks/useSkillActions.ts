import { useMemo } from "react"
import { useAppDispatch, useAppSelector } from "stores/AppStore"
import { getSkillData } from "features/cardCreator/skills/skillData"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { SkillType } from "features/cardCreator/types/SkillTypes"
import { MoveDirection, SkillActionsProps } from "features/cardCreator/types/SkillActions"
import { useSetActiveTab } from "features/cardCreator/contexts/ActiveTabContext"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { findCustomEffectUsages } from "features/cardCreator/utils/keywords/statusEffectIds"
import { pagesUsingSkill } from "features/cardCreator/utils/card/pages"
import { useCardActions, useCardSelector } from "./useCardInfo"

export interface SkillActions {
    moveSkill: (fromId: string, toId: string) => void
    moveSkillBy: (id: string, direction: MoveDirection) => void
    moveSkillTo: (id: string, position: number) => void
    setHidden: (id: string, hidden: boolean) => void
    deleteSkill: (id: string) => void
    changeSkillType: (id: string, type: SkillType) => void
    actionsFor: (id: string) => SkillActionsProps
}

export function useSkillActions(): SkillActions {
    const dispatch = useAppDispatch()
    const editor = useCardEditor()
    const setActiveTab = useSetActiveTab()
    const skillDetails = useCardSelector(info => info.skillDetails)
    const pages = useCardSelector(info => info.pages)
    const page = useAppSelector(editor.selectOpenPage)
    const { moveSkill: moveAction, deleteSkill: deleteAction, updateSkill, setSkillHidden, setSkillShortened } = useCardActions()

    return useMemo(() => {
        const visibleIds = page.skills.filter(skill => !skill.hidden).map(skill => skill.skillId)

        const moveSkill = (fromId: string, toId: string) => {
            if (fromId !== toId) dispatch(moveAction({ fromId, toId }))
        }

        const moveSkillTo = (id: string, position: number) => {
            const target = visibleIds[position]
            if (target !== undefined) moveSkill(id, target)
        }

        const moveSkillBy = (id: string, direction: MoveDirection) => {
            const index = visibleIds.indexOf(id)
            if (index >= 0) moveSkillTo(id, index + direction)
        }

        const setHidden = (id: string, hidden: boolean) => dispatch(setSkillHidden({ skillId: id, hidden }))
        const setShortened = (id: string, shortened: boolean) => dispatch(setSkillShortened({ skillId: id, shortened }))

        const deleteSkill = (id: string) => {
            const next = skillDetails.filter(skill => skill.inputId !== id)
            if (next.length === skillDetails.length) return
            setActiveTab(current => {
                const openId = skillDetails[current]?.inputId
                if (openId === undefined) return current
                if (openId === id) return next.length > 0 ? Math.min(current, next.length - 1) : -1
                return next.findIndex(skill => skill.inputId === openId)
            })
            dispatch(deleteAction(id))
        }

        const changeSkillType = (id: string, type: SkillType) => {
            const index = skillDetails.findIndex(skill => skill.inputId === id)
            if (index >= 0) dispatch(updateSkill({ index, skill: { ...getSkillData(type).create(), inputId: id } }))
        }

        const deleteWarningFor = (skill: SkillDetail): readonly string[] => {
            const shownOn = pagesUsingSkill(pages, skill.inputId).map(shown => shown.name)
            const pageWarning = shownOn.length > 0 ? [`Shown on: ${shownOn.join(", ")}`] : []
            if (skill.type !== "CustomEffect") return pageWarning
            const usages = findCustomEffectUsages(skillDetails, skill.inputId)
            if (usages.length === 0) return pageWarning
            return [
                ...pageWarning,
                "Still used in:",
                ...usages.map(usage => usage.label),
                `Those places will show [${skill.name || "name"}] instead.`,
            ]
        }

        const actionsFor = (id: string): SkillActionsProps => {
            const skill = skillDetails.find(s => s.inputId === id) as SkillDetail
            const position = visibleIds.indexOf(id)
            return {
                type: skill.type,
                pageName: page.name,
                shownOn: pagesUsingSkill(pages, id).map(shown => ({ id: shown.id, name: shown.name })),
                onOpenPage: pageId => dispatch(editor.pageActions.selectPage(pageId)),
                hidden: position < 0,
                onSetHidden: hidden => setHidden(id, hidden),
                shortened: page.skills.find(entry => entry.skillId === id)?.shortened ?? false,
                onSetShortened: shortened => setShortened(id, shortened),
                position,
                positions: visibleIds.length,
                canMoveUp: position > 0,
                canMoveDown: position >= 0 && position < visibleIds.length - 1,
                onChangeType: type => changeSkillType(id, type),
                onMove: direction => moveSkillBy(id, direction),
                onMoveTo: target => moveSkillTo(id, target),
                onDelete: () => deleteSkill(id),
                getDeleteWarning: () => deleteWarningFor(skill),
            }
        }

        return { moveSkill, moveSkillBy, moveSkillTo, setHidden, setShortened, deleteSkill, changeSkillType, actionsFor }
    }, [skillDetails, pages, page, editor, setActiveTab, dispatch, moveAction, deleteAction, updateSkill, setSkillHidden, setSkillShortened])
}
