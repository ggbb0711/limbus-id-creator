import { Node } from "@tiptap/core"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { statusEffectNameFromHtml } from "features/cardCreator/utils/keywords/statusEffectClipboard"
import { STATUS_EFFECT_ATTRIBUTE, STATUS_EFFECT_NAME_ATTRIBUTE, parseStatusEffectId } from "features/cardCreator/utils/keywords/statusEffectIds"

export interface StatusEffectNodeAttrs {
    id: string | null
    name: string | null
    html: string
}

function attrsOf(el: HTMLElement): StatusEffectNodeAttrs {
    const attribute = el.getAttribute(STATUS_EFFECT_ATTRIBUTE) ?? ""
    return parseStatusEffectId(attribute)
        ? { id: attribute, name: el.getAttribute(STATUS_EFFECT_NAME_ATTRIBUTE), html: "" }
        : { id: null, name: null, html: sanitizeCardHtml(attribute) }
}

const StatusEffectNode = Node.create({
    name: "statusEffect",
    group: "inline",
    inline: true,
    atom: true,

    addAttributes() {
        return {
            id: { default: null },
            name: { default: null },
            html: { default: "" },
        }
    },

    parseHTML() {
        return [
            {
                tag: `span[${STATUS_EFFECT_ATTRIBUTE}]`,
                getAttrs: node => attrsOf(node as HTMLElement),
            },
            {
                tag: "span[contenteditable='false']",
                getAttrs: node => ({ html: sanitizeCardHtml((node as HTMLElement).outerHTML) }),
            },
        ]
    },

    renderText({ node }) {
        return node.attrs.name ?? statusEffectNameFromHtml(node.attrs.html)
    },

    renderHTML({ node }) {
        const { id, name, html } = node.attrs as StatusEffectNodeAttrs
        const element = document.createElement("span")
        if (id && parseStatusEffectId(id)) {
            element.setAttribute(STATUS_EFFECT_ATTRIBUTE, id)
            element.setAttribute(STATUS_EFFECT_NAME_ATTRIBUTE, name ?? "")
            return { dom: element }
        }
        const safeHtml = sanitizeCardHtml(html)
        element.setAttribute(STATUS_EFFECT_ATTRIBUTE, safeHtml)
        element.innerHTML = safeHtml
        return { dom: element }
    },
})

export default StatusEffectNode
