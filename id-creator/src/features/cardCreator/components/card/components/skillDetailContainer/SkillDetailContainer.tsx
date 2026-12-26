import React, { ReactElement, useCallback, useEffect, useRef, useState } from "react";
import { computeColumns } from "features/cardCreator/utils/layout/computeColumns";
import "./SkillDetailContainer.css"
import { SkillDetail } from "features/cardCreator/types/SkillDetail";
import { CardLayout } from "features/cardCreator/constants";
import { SkillActions } from "features/cardCreator/hooks/useSkillActions";
import { SkillContextMenu } from "features/cardCreator/components/skillActionsMenu/SkillActionsMenu";

import DragAndDroppableSkill from "../dragAndDroppableSkill/DragAndDroppableSkill";
import SkillCardSection from "../skillCardSection/SkillCardSection";


const NO_SHORT_SKILLS: ReadonlySet<string> = new Set()

export default function SkillDetailContainer({skillDetails,draggingHandler,selectSkill,skillActions,layout="Horizontal",cardHeight,shortened=NO_SHORT_SKILLS,preview=false,readOnly=false}:{
        skillDetails:SkillDetail[],
        preview?:boolean,
        readOnly?:boolean,
        shortened?:ReadonlySet<string>,
        draggingHandler:(isDragging:boolean)=>void,
        selectSkill:(skillId:string)=>void,
        skillActions:SkillActions,
        layout?:CardLayout,
        cardHeight?:number
    }):ReactElement{
    const isVertical = layout === "Vertical"
    const containerRef=useRef<HTMLDivElement>(null)    
    const [currentWidth,setCurrentWidth]=useState(700)
    
    
    const printSinnerSkill = useCallback((skill: SkillDetail): ReactElement => {
        const display = preview ? "Preview" : shortened.has(skill.inputId) ? "Short" : "Full"
        return (
            <DragAndDroppableSkill
                skill={skill}
                dropHandler={(item) => skillActions.moveSkill(item.skill.inputId, skill.inputId)}
                isDraggingHandler={draggingHandler}
            >
                <SkillCardSection skill={skill} display={display}/>
            </DragAndDroppableSkill>
        );
    }, [skillActions, draggingHandler, shortened, preview])

    const printWithMenu = (skill: SkillDetail): ReactElement => readOnly
        ? <div key={skill.inputId} className="skill-context-trigger" onClick={()=>selectSkill(skill.inputId)}>
            <SkillCardSection skill={skill} display={preview ? "Preview" : shortened.has(skill.inputId) ? "Short" : "Full"}/>
        </div>
        : <SkillContextMenu key={skill.inputId} {...skillActions.actionsFor(skill.inputId)}>
            <div className="skill-context-trigger" onClick={()=>selectSkill(skill.inputId)}>
                {printSinnerSkill(skill)}
            </div>
        </SkillContextMenu>

    useEffect(()=>{
        const container = containerRef.current
        if(!container || isVertical || preview) return
        const measure = () => {
            const heights = Array.from(container.children, child => (child as HTMLElement).clientHeight)
            setCurrentWidth(computeColumns(heights, container.clientHeight).width)
        }
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(container)
        Array.from(container.children).forEach(child => observer.observe(child))
        return () => observer.disconnect()
    },[skillDetails, isVertical, cardHeight, shortened, preview])

    if (preview) {
        const passives = skillDetails.filter(skill => skill.type === "PassiveSkill")
        return <div className={`preview-skill-container ${isVertical ? "vertical" : ""}`}>
            <div className="preview-skill-row">{skillDetails.filter(skill => skill.type !== "PassiveSkill").map(printWithMenu)}</div>
            {passives.length > 0 && <div className="preview-passive-list">{passives.map(printWithMenu)}</div>}
        </div>
    }

    return(
        <div className={`skill-detail-container ${isVertical ? "vertical" : ""}`} ref={containerRef} style={isVertical ? undefined : {width:Math.max(currentWidth,700)}}>
            {skillDetails.map(printWithMenu)}
        </div>
    )
}