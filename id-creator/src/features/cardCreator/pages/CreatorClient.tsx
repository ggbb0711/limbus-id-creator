'use client'
import dynamic from "next/dynamic";
import Spinner from "components/ui/spinner/Spinner";
import { CardType } from "features/cardCreator/editors/CardEditorDefinition";

function Loading() {
    return <div className="center-element-vertically" style={{ flex: 1 }}><Spinner /></div>
}

const CardTypeEditor = dynamic(() => import("./CardTypeEditor"), { ssr: false, loading: Loading })

export const CardViewer = dynamic(() => import("./CardViewer"), { ssr: false, loading: Loading })

const editorFor = (type: CardType) => function Creator() {
    return <CardTypeEditor type={type} />
}

export const IdCreator = editorFor("id")
export const EgoCreator = editorFor("ego")
