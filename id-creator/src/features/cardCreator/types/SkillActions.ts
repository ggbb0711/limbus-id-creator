import { SkillType } from "features/cardCreator/types/SkillTypes"

export enum MoveDirection {
    Up = -1,
    Down = 1,
}

export interface SkillActionsProps {
    type: SkillType
    pageName: string
    shownOn: readonly { id: string, name: string }[]
    onOpenPage: (pageId: string) => void
    hidden: boolean
    onSetHidden: (hidden: boolean) => void
    shortened: boolean
    onSetShortened: (shortened: boolean) => void
    position: number
    positions: number
    canMoveUp: boolean
    canMoveDown: boolean
    onChangeType: (type: SkillType) => void
    onMove: (direction: MoveDirection) => void
    onMoveTo: (position: number) => void
    onDelete: () => void
    getDeleteWarning?: () => readonly string[]
}
