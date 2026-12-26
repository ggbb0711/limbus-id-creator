import React, { useEffect, useRef } from "react"
import { useEditor, EditorContent, ReactNodeViewRenderer, ReactRenderer } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Paragraph from "@tiptap/extension-paragraph"

const PreserveParagraph = Paragraph.extend({ whitespace: "pre" as const })
import { Underline } from "@tiptap/extension-underline"
import { TextStyle, FontSize } from "@tiptap/extension-text-style"
import { Color } from "@tiptap/extension-color"
import { Image } from "@tiptap/extension-image"
import { DOMSerializer, Node as ProseMirrorNode } from "@tiptap/pm/model"
import { Plugin } from "@tiptap/pm/state"
import tippy, { Instance as TippyInstance } from "tippy.js"
import KeywordSuggestion from "./extensions/KeywordSuggestion"
import StatusEffectNode, { StatusEffectNodeAttrs } from "./extensions/StatusEffectNode"
import StatusEffectChipView from "./extensions/StatusEffectChipView"
import SuggestionDropdown, { SuggestionDropdownRef } from "./suggestionDropdown/SuggestionDropdown"
import Toolbar from "./toolbar/Toolbar"
import "./TipTapEditor.css"
import { filterKeywordSuggestions, replaceKeywordsAsNodes } from "features/cardCreator/utils/keywords/keywords"
import { useStatusEffectPopup } from "features/cardCreator/contexts/StatusEffectPopupContext"
import { StatusEffectData, useStatusEffectData } from "features/cardCreator/contexts/StatusEffectContext"
import { isStatusEffectId, statusEffectIdSpan } from "features/cardCreator/utils/keywords/statusEffectIds"
import { escapeHtml } from "features/cardCreator/utils/keywords/escapeHtml"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { CardHtmlAttribute } from "config/cardHtml"
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext"
import { containsStatusEffect, htmlToKeywordText } from "features/cardCreator/utils/keywords/statusEffectClipboard"

function pastedText(clipboard: DataTransfer | null, matchList: { [key: string]: string }): string {
    const html = clipboard?.getData("text/html") ?? ""
    if (html) {
        const template = document.createElement("template")
        template.innerHTML = html
        if (containsStatusEffect(template.content)) return htmlToKeywordText(html, matchList)
    }
    return clipboard?.getData("text/plain") ?? ""
}

interface TipTapEditorProps {
    inputId: string
    content: string
    changeHandler: (html: string) => void
    matchList: { [key: string]: string }
}

interface StatusEffectChipOptions {
    chipHtmlFor: (id: string) => string | undefined
}

const StatusEffectNodeWithChip = StatusEffectNode.extend<StatusEffectChipOptions>({
    addOptions() {
        return { chipHtmlFor: () => undefined }
    },

    addNodeView() {
        return ReactNodeViewRenderer(StatusEffectChipView)
    },

    addProseMirrorPlugins() {
        const { nodes, marks } = DOMSerializer.fromSchema(this.editor.schema)
        const chipHtmlFor = this.options.chipHtmlFor
        const copiedChip = (node: ProseMirrorNode) => {
            const { id, name } = node.attrs as StatusEffectNodeAttrs
            if (!isStatusEffectId(id)) return nodes.statusEffect(node)
            const element = document.createElement("span")
            element.setAttribute(CardHtmlAttribute.StatusEffect, id)
            element.setAttribute(CardHtmlAttribute.StatusEffectName, name ?? "")
            element.innerHTML = sanitizeCardHtml(chipHtmlFor(id) ?? escapeHtml(name ?? ""))
            return element
        }
        return [new Plugin({ props: { clipboardSerializer: new DOMSerializer({ ...nodes, statusEffect: copiedChip }, marks) } })]
    },
})

function keywordNodeAttrs(statusEffects: StatusEffectData, keyword: string, keywordHtml: string) {
    const entry = statusEffects.nodeFor(keyword, keywordHtml)
    return entry ? { id: entry.id, name: entry.name } : { html: keywordHtml }
}

export default function TipTapEditor({ inputId, content, changeHandler, matchList }: TipTapEditorProps) {
    const matchListRef = useRef(matchList)
    matchListRef.current = matchList

    const statusEffects = useStatusEffectData()
    const statusEffectsRef = useRef(statusEffects)
    useEffect(() => { statusEffectsRef.current = statusEffects }, [statusEffects])

    const changeHandlerRef = useRef(changeHandler)
    changeHandlerRef.current = changeHandler

    const inputIdRef = useRef(inputId)

    const { openFromElement, close: closeStatusEffectPopup } = useStatusEffectPopup()

    const readOnly = useReadOnly()
    const editor = useEditor({
        editable: !readOnly,
        extensions: [
            StarterKit.configure({
                heading: false,
                blockquote: false,
                codeBlock: false,
                bulletList: false,
                orderedList: false,
                listItem: false,
                paragraph: false,
            }),
            PreserveParagraph,
            Underline,
            TextStyle,
            Color,
            Image.configure({ inline: true, allowBase64: true }),
            FontSize,
            StatusEffectNodeWithChip.configure({ chipHtmlFor: id => statusEffectsRef.current.get(id)?.html }),
            KeywordSuggestion.configure({
                suggestion: {
                    char: "[",
                    allowSpaces: false,
                    items: ({ query }) => filterKeywordSuggestions(matchListRef.current, query, 100),
                    command: ({ editor: cmdEditor, range, props: itemProps }) => {
                        cmdEditor
                            .chain()
                            .focus()
                            .deleteRange(range)
                            .insertContent([
                                { type: "statusEffect", attrs: keywordNodeAttrs(statusEffectsRef.current, itemProps.keyword, itemProps.html) },
                                { type: "text", text: " " },
                            ])
                            .run()
                    },
                    render: () => {
                        let component: ReactRenderer<SuggestionDropdownRef>
                        let popup: TippyInstance[]
                        let currentQuery = ""
                        let currentCommand: ((props: any) => void) | null = null

                        return {
                            onStart: (suggestionProps) => {
                                currentQuery = suggestionProps.query
                                currentCommand = suggestionProps.command
                                component = new ReactRenderer(SuggestionDropdown, {
                                    props: suggestionProps,
                                    editor: suggestionProps.editor,
                                })

                                if (!suggestionProps.clientRect) return

                                popup = tippy("body", {
                                    getReferenceClientRect: suggestionProps.clientRect as () => DOMRect,
                                    appendTo: () => document.body,
                                    content: component.element,
                                    showOnCreate: true,
                                    interactive: true,
                                    trigger: "manual",
                                    placement: "bottom-start",
                                })
                            },
                            onUpdate: (suggestionProps) => {
                                currentQuery = suggestionProps.query
                                currentCommand = suggestionProps.command
                                component?.updateProps(suggestionProps)
                                if (suggestionProps.clientRect && popup?.[0]) {
                                    popup[0].setProps({
                                        getReferenceClientRect: suggestionProps.clientRect as () => DOMRect,
                                    })
                                }
                            },
                            onKeyDown: ({ event }) => {
                                if (event.key === "Escape") {
                                    popup?.[0]?.hide()
                                    return true
                                }
                                // When ']' is typed, auto-complete if exact keyword match exists
                                if (event.key === "]" && currentCommand) {
                                    const list = matchListRef.current
                                    const key = currentQuery.toLowerCase()
                                    if (list[key]) {
                                        currentCommand({ keyword: key, html: list[key] })
                                        return true
                                    }
                                }
                                return component?.ref?.onKeyDown({ event }) ?? false
                            },
                            onExit: () => {
                                popup?.[0]?.destroy()
                                component?.destroy()
                            },
                        }
                    },
                },
            }),
        ],
        content,
        editorProps: {
            attributes: () => ({ id: inputIdRef.current, role: "textbox", "aria-multiline": "true", "aria-labelledby": `${inputIdRef.current}-label` }),
            handlePaste: (view, event) => {
                event.preventDefault()
                view.dispatch(view.state.tr.insertText(pastedText(event.clipboardData, matchListRef.current)))
                return true
            },
        },
        onUpdate: ({ editor }) => {
            let html = editor.getHTML()
            const processedForEditor = replaceKeywordsAsNodes(html, matchListRef.current, (keyword, keywordHtml) => {
                const entry = statusEffectsRef.current.nodeFor(keyword, keywordHtml)
                return entry && statusEffectIdSpan(entry.id, entry.name)
            })
            if (processedForEditor !== html) {
                const { from } = editor.state.selection
                editor.commands.setContent(processedForEditor, { emitUpdate: false })
                const maxPos = editor.state.doc.content.size
                const safePos = Math.min(from, maxPos)
                editor.commands.focus(safePos)
                html = editor.getHTML()
            }
            changeHandlerRef.current(html)
        },
    })

    useEffect(() => {
        inputIdRef.current = inputId
        if (editor && !editor.isDestroyed) {
            editor.commands.setContent(content, { emitUpdate: false })
        }
    }, [inputId])

    useEffect(() => {
        if (editor && !editor.isDestroyed) {
            const currentHtml = editor.getHTML()
            if (content !== currentHtml) {
                editor.commands.setContent(content, { emitUpdate: false })
            }
        }
    }, [content])

    return (
        <div className="tiptap-editor-wrapper">
            {!readOnly && <Toolbar editor={editor} />}
            <div onClick={e => openFromElement(e.target)}>
                <EditorContent editor={editor} className="tiptap-editor-content" onKeyDown={closeStatusEffectPopup} />
            </div>
        </div>
    )
}
