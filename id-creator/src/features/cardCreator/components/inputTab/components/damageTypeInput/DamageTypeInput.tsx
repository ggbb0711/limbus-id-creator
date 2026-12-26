import React from "react";
import { ReactElement } from "react";
import "./DamageTypeInput.css"
import { DamageType } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext";

export default function DamageTypeInput({onChangeDamageType,activeDamageType,disabled}:{onChangeDamageType:(damageType:DamageType)=>void,activeDamageType:DamageType,disabled?:boolean}):ReactElement{
    const isDisabled = useReadOnly() || disabled === true
    const pick = (damageType: DamageType) => { if (!isDisabled) onChangeDamageType(damageType) }
    return <div className="damage-type-input-container">
        {isDisabled?<div className="disabled"></div>:<></>}
        <img src={staticImageUrl("/Images/attack/attackt_Blunt.webp")} alt="Blunt damage" className={`damage-type-input-option ${activeDamageType==="Blunt"?"active":""}`} onClick={()=>pick("Blunt")} />
        <img src={staticImageUrl("/Images/attack/attackt_Pierce.webp")} alt="Pierce damage" className={`damage-type-input-option ${activeDamageType==="Pierce"?"active":""}`} onClick={()=>pick("Pierce")} />
        <img src={staticImageUrl("/Images/attack/attackt_Slash.webp")} alt="Slash damage" className={`damage-type-input-option ${activeDamageType==="Slash"?"active":""}`} onClick={()=>pick("Slash")} />
    </div>
}