'use client'
import React, { ReactElement } from "react"
import { NodeViewWrapper, ReactNodeViewProps } from "@tiptap/react"
import { useStatusEffectData } from "features/cardCreator/contexts/StatusEffectContext"
import { escapeHtml } from "features/cardCreator/utils/keywords/escapeHtml"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { StatusEffectNodeAttrs } from "./StatusEffectNode"
import { staticImageHtml } from "utils/image/staticImageUrl"

export default function StatusEffectChipView({ node }: ReactNodeViewProps): ReactElement {
    const { id, name, html } = node.attrs as StatusEffectNodeAttrs
    const entry = useStatusEffectData().get(id ?? "")
    const chip = id ? entry?.html ?? `[${escapeHtml(name || id)}]` : html
    return <NodeViewWrapper as="span" data-status-effect={id ?? ""} contentEditable={false}
        dangerouslySetInnerHTML={{ __html: staticImageHtml(sanitizeCardHtml(chip)) }}/>
}
