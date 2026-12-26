import React from "react";
import { ReactElement } from "react";
import "./DefenseTypeInput.css"
import { DefenseType } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext";

export default function DefenseTypeInput({onChangeDefenseType,activeDefenseType}:{onChangeDefenseType:(defenseType:DefenseType)=>void,activeDefenseType:DefenseType}):ReactElement{
    const isDisabled = useReadOnly()
    const pick = (defenseType: DefenseType) => { if (!isDisabled) onChangeDefenseType(defenseType) }
    return <div className="defense-type-input-container">
        {isDisabled?<div className="disabled"></div>:<></>}
        <img src={staticImageUrl("/Images/defense/defense_Block.webp")} alt="Block" className={`defense-type-input-option ${activeDefenseType==="Block"?"active":""}`} onClick={()=>pick("Block")} />
        <img src={staticImageUrl("/Images/defense/defense_Dodge.webp")} alt="Dodge" className={`defense-type-input-option ${activeDefenseType==="Dodge"?"active":""}`} onClick={()=>pick("Dodge")} />
        <img src={staticImageUrl("/Images/defense/defense_Counter.webp")} alt="Counter" className={`defense-type-input-option ${activeDefenseType==="Counter"?"active":""}`} onClick={()=>pick("Counter")} />
        <img src={staticImageUrl("/Images/defense/defense_ClashableCounter.webp")} alt="Clashable Counter" className={`defense-type-input-option ${activeDefenseType==="ClashableCounter"?"active":""}`} onClick={()=>pick("ClashableCounter")} />
        <img src={staticImageUrl("/Images/defense/defense_ClashableGuard.webp")} alt="Clashable Guard" className={`defense-type-input-option ${activeDefenseType==="ClashableGuard"?"active":""}`} onClick={()=>pick("ClashableGuard")} />
    </div>
}