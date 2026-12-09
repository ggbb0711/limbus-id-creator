import { Node } from "@tiptap/core"
import { sanitizeCardHtml } from "utils/htmlUtils"
import { statusEffectNameFromHtml } from "features/cardCreator/utils/keywords/statusEffectClipboard"
import { CardHtmlAttribute } from "config/cardHtml"
import { isStatusEffectId } from "features/cardCreator/utils/keywords/statusEffectIds"

export interface StatusEffectNodeAttrs {
    id: string | null
    name: string | null
    html: string
}

function nodeAttrsFromElement(el: HTMLElement): StatusEffectNodeAttrs {
    const attribute = el.getAttribute(CardHtmlAttribute.StatusEffect)
    return isStatusEffectId(attribute)
        ? { id: attribute, name: el.getAttribute(CardHtmlAttribute.StatusEffectName), html: "" }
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
                tag: `span[${CardHtmlAttribute.StatusEffect}]`,
                getAttrs: node => nodeAttrsFromElement(node as HTMLElement),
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
        if (isStatusEffectId(id)) {
            element.setAttribute(CardHtmlAttribute.StatusEffect, id)
            element.setAttribute(CardHtmlAttribute.StatusEffectName, name ?? "")
            return { dom: element }
        }
        const safeHtml = sanitizeCardHtml(html)
        element.setAttribute(CardHtmlAttribute.StatusEffect, safeHtml)
        element.innerHTML = safeHtml
        return { dom: element }
    },
})

export default StatusEffectNode
