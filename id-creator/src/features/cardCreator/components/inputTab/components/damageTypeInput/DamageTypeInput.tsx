import React from "react";
import { ReactElement } from "react";
import "./DamageTypeInput.css"
import { DamageType } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";

export default function DamageTypeInput({onChangeDamageType,activeDamageType,disabled}:{onChangeDamageType:(damageType:DamageType)=>void,activeDamageType:DamageType,disabled?:boolean}):ReactElement{
    return <div className="damage-type-input-container">
        {disabled?<div className="disabled"></div>:<></>}
        <img src={staticImageUrl("/Images/attack/attackt_Blunt.webp")} alt="Blunt damage" className={`damage-type-input-option ${activeDamageType==="Blunt"?"active":""}`} onClick={()=>onChangeDamageType("Blunt")} />
        <img src={staticImageUrl("/Images/attack/attackt_Pierce.webp")} alt="Pierce damage" className={`damage-type-input-option ${activeDamageType==="Pierce"?"active":""}`} onClick={()=>onChangeDamageType("Pierce")} />
        <img src={staticImageUrl("/Images/attack/attackt_Slash.webp")} alt="Slash damage" className={`damage-type-input-option ${activeDamageType==="Slash"?"active":""}`} onClick={()=>onChangeDamageType("Slash")} />
    </div>
}