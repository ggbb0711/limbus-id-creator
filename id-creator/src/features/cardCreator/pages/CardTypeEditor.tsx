'use client'
import React, { ReactElement } from "react";
import { CARD_EDITORS } from "features/cardCreator/editors/cardEditors";
import { CardType } from "features/cardCreator/editors/CardEditorDefinition";
import CardEditor from "./CardEditor";

export default function CardTypeEditor({ type }: { type: CardType }): ReactElement {
    return <CardEditor editor={CARD_EDITORS[type]} />
}
