'use client'
import React, { ReactElement, useState } from "react"
import { createPortal } from "react-dom"
import "features/cardCreator/components/card/sections/SinnerSkill.css"
import "features/cardCreator/components/inputTab/inputStatPage/InputStatPage.css"
import "./SkillGrid.css"
import AddIcon from "assets/icons/AddIcon"
import DeleteIcon from "assets/icons/DeleteIcon"
import ViewIcon from "assets/icons/ViewIcon"
import ViewOffIcon from "assets/icons/ViewOffIcon"
import AccordionSection from "components/ui/accordionSection/AccordionSection"
import ConfirmDialog from "components/ui/confirmDialog/ConfirmDialog"
import { SkillFrame } from "features/cardCreator/components/card/sections/activeSkillSection/ActiveSkillSection"
import { assetPaths } from "features/cardCreator/utils/card/assetPaths"
import DropdownMenu, { dropdownMenuParts as Menu } from "components/ui/dropdownMenu/DropdownMenu"
import { appConfig } from "config/env.client"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { useCardActions, useCardSelector } from "features/cardCreator/hooks/useCardInfo"
import { useSkillActions } from "features/cardCreator/hooks/useSkillActions"
import { SKILL_DATA, getSkillData } from "features/cardCreator/skills/skillData"
import { SkillDetail, isActiveSkill } from "features/cardCreator/types/SkillDetail"
import { SKILL_TYPES } from "features/cardCreator/types/SkillTypes"
import { useAddAlert } from "hooks/useAddAlert"
import { useAppDispatch, useAppSelector } from "stores/AppStore"
import { staticImageUrl } from "utils/image/staticImageUrl"

const plainName = (skill: SkillDetail) => skill.name.replace(/<[^>]*>/g, "").trim()

function SkillIcon({ skill }: { skill: SkillDetail }): ReactElement {
    if (isActiveSkill(skill)) {
        const { skillAffinity, skillFrame, skillImage } = skill
        const placeholder = skillAffinity !== "None" ? assetPaths.affinityBig(skillAffinity) : getSkillData(skill.type).tabIcon(skill)
        return <span className="skill-grid-icon skill-splash">
            <SkillFrame skillAffinity={skillAffinity} skillFrame={skillFrame}/>
            <span className="splash-container" style={{ backgroundColor: `var(--${skillAffinity})` }}>
                <img className={skillImage ? "skill-image" : "placeholder-skill"} src={staticImageUrl(skillImage || placeholder)} alt=""/>
            </span>
        </span>
    }
    return <span className="skill-grid-icon skill-grid-icon-plain">
        <img src={staticImageUrl(getSkillData(skill.type).tabIcon(skill))} alt=""/>
    </span>
}

export const matchesSearch = (skill: SkillDetail, search: string) =>
    plainName(skill).toLowerCase().includes(search.trim().toLowerCase())

export default function SkillGrid({ selectedIndex, onSelect, readOnly = false }: { selectedIndex: number, onSelect: (index: number) => void, readOnly?: boolean }): ReactElement {
    const dispatch = useAppDispatch()
    const editor = useCardEditor()
    const addAlert = useAddAlert()
    const { addSkill } = useCardActions()
    const skillDetails = useCardSelector(info => info.skillDetails)
    const page = useAppSelector(editor.selectOpenPage)
    const { setHidden, deleteSkill, actionsFor } = useSkillActions()
    const [search, setSearch] = useState("")
    const [deleting, setDeleting] = useState<SkillDetail | null>(null)

    const hidden = new Set(page.skills.filter(skill => skill.hidden).map(skill => skill.skillId))
    const isFull = skillDetails.length >= appConfig.limits.card.maxSkills
    const entries = skillDetails.map((skill, index) => ({ skill, index }))
        .filter(({ skill }) => matchesSearch(skill, search) && !(readOnly && hidden.has(skill.inputId)))

    function add(skill: SkillDetail) {
        if (isFull) addAlert("Failure", `There can only be ${appConfig.limits.card.maxSkills} or fewer skills/effects`)
        else {
            dispatch(addSkill(skill))
            onSelect(skillDetails.length)
        }
    }

    return <div className="skill-grid">
        {!readOnly && <DropdownMenu trigger={<button type="button" className="main-button skill-grid-add" disabled={isFull}><AddIcon/> Add skill</button>}>
            {SKILL_TYPES.map(type => <Menu.Item key={type} onSelect={() => add(SKILL_DATA[type].create())}>
                <img className="menu-item-icon" src={staticImageUrl(SKILL_DATA[type].icon)} alt=""/>{SKILL_DATA[type].addLabel}
            </Menu.Item>)}
        </DropdownMenu>}
        <div className="input-container skill-grid-search">
            <label className="input-label" htmlFor="skill-grid-search">Search skills:</label>
            <input type="search" id="skill-grid-search" className="input stat-page-input-border block" placeholder="Search by name, every type" value={search} onChange={event => setSearch(event.target.value)}/>
        </div>
        {entries.length === 0 && <p className="skill-grid-empty">{search ? `No skill is named "${search}".` : readOnly ? "This page shows no skills." : "This card has no skills yet."}</p>}
        {SKILL_TYPES.map(type => {
            const group = entries.filter(({ skill }) => skill.type === type)
            if (group.length === 0) return null
            return <section key={type} className="skill-grid-group" aria-label={SKILL_DATA[type].label}>
                <AccordionSection title={`${SKILL_DATA[type].label} (${group.length})`}>
                <ul className="skill-grid-cells">
                    {group.map(({ skill, index }) => {
                        const isHidden = hidden.has(skill.inputId)
                        const label = plainName(skill) || `${SKILL_DATA[type].label} ${index + 1}`
                        return <li key={skill.inputId} className={`skill-grid-cell ${index === selectedIndex ? "selected" : ""} ${isHidden ? "hidden-on-page" : ""}`}>
                            {!readOnly && <div className="skill-grid-cell-actions">
                                <button type="button" aria-label={`${isHidden ? "Show" : "Hide"} ${label} on ${page.name}`} aria-pressed={!isHidden}
                                    onClick={() => setHidden(skill.inputId, !isHidden)}>
                                    {isHidden ? <ViewOffIcon width={18} height={18} fill="currentColor"/> : <ViewIcon width={18} height={18} fill="currentColor"/>}
                                </button>
                                <button type="button" aria-label={`Delete ${label}`} onClick={() => setDeleting(skill)}><DeleteIcon/></button>
                            </div>}
                            <button type="button" className="skill-grid-select" onClick={() => onSelect(index)}>
                                <SkillIcon skill={skill}/>
                                <span className="skill-grid-name">{label}</span>
                            </button>
                        </li>
                    })}
                </ul>
                </AccordionSection>
            </section>
        })}
        {deleting && createPortal(<ConfirmDialog
            message={`Delete "${plainName(deleting) || SKILL_DATA[deleting.type].label}"?`}
            details={actionsFor(deleting.inputId).getDeleteWarning?.()}
            onConfirm={() => { deleteSkill(deleting.inputId); setDeleting(null) }}
            onCancel={() => setDeleting(null)}/>, document.body)}
    </div>
}
