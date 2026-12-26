import React, { CSSProperties, ReactElement, ReactNode } from "react"
import "features/cardCreator/components/inputTab/InputPage.css"
import AccordionSection from "components/ui/accordionSection/AccordionSection"
import { SkillActionsDropdown } from "features/cardCreator/components/skillActionsMenu/SkillActionsMenu"
import { SKILL_DATA } from "features/cardCreator/skills/skillData"
import { EditOnly } from "features/cardCreator/contexts/ReadOnlyContext";
import { SkillActionsProps } from "features/cardCreator/types/SkillActions"

interface SkillPageShellProps {
    className?: string
    style?: CSSProperties
    actions: SkillActionsProps
    children: ReactNode
}

export default function SkillPageShell({ className = "", style, actions, children }: SkillPageShellProps): ReactElement {
    return <div className={`input-page ${className}`} style={style}>
        <EditOnly>
            <div className="input-page-icon-container">
                <SkillActionsDropdown {...actions}/>
            </div>
        </EditOnly>
        <h2 className="input-page-type">{SKILL_DATA[actions.type].label}</h2>
        <EditOnly>
        <AccordionSection title="Visibility">
            <label className="input-page-visibility">
                <input type="checkbox" checked={!actions.hidden} onChange={event => actions.onSetHidden(!event.target.checked)}/>
                Show on {actions.pageName}
            </label>
            <label className="input-page-visibility">
                <input type="checkbox" checked={actions.shortened} onChange={event => actions.onSetShortened(event.target.checked)}/>
                Shorten on {actions.pageName}
            </label>
            <div className="input-page-seen-on">
                <span>Seen on:</span>
                {actions.shownOn.length > 0
                    ? actions.shownOn.map(page => <button key={page.id} type="button" className="input-page-seen-on-link" onClick={() => actions.onOpenPage(page.id)}>{page.name}</button>)
                    : <span>no page</span>}
            </div>
        </AccordionSection>
        </EditOnly>
        {children}
    </div>
}
