'use client'
import React, { ReactElement, useEffect } from "react"
import { NodeViewWrapper, ReactNodeViewProps } from "@tiptap/react"
import { useStatusEffectData } from "features/cardCreator/contexts/StatusEffectContext"
import { escapeHtml } from "features/cardCreator/utils/keywords/escapeHtml"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { StatusEffectNodeAttrs } from "./StatusEffectNode"

export default function StatusEffectChipView({ node, updateAttributes }: ReactNodeViewProps): ReactElement {
    const { id, name, html } = node.attrs as StatusEffectNodeAttrs
    const entry = useStatusEffectData().get(id ?? "")

    useEffect(() => {
        if (entry && entry.name !== name) updateAttributes({ name: entry.name })
    }, [entry, name, updateAttributes])

    const chip = id ? entry?.html ?? `[${escapeHtml(name || id)}]` : html
    return <NodeViewWrapper as="span" data-status-effect={id ?? ""} contentEditable={false}
        dangerouslySetInnerHTML={{ __html: sanitizeCardHtml(chip) }}/>
}
