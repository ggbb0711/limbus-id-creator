import React from "react";
import { ReactElement } from "react";
import "./SinAffinityInput.css"
import { SinAffinity } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext";

export default function SinAffinityInput({onChangeSinAffinity,activeSin,disabled}:{onChangeSinAffinity:(sinAffinity:SinAffinity)=>void,activeSin:SinAffinity,disabled?:boolean}):ReactElement{
    const isDisabled = useReadOnly() || disabled === true
    const pick = (sinAffinity: SinAffinity) => { if (!isDisabled) onChangeSinAffinity(sinAffinity) }
    return <div className="sin-affinity-input-container">
        {isDisabled?<div className="disabled"></div>:<></>}
        <img className={`sin-affinity-input-option ${activeSin==="Wrath"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Wrath_big.webp")} alt="Wrath" onClick={()=>pick("Wrath")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Lust"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Lust_big.webp")} alt="Lust" onClick={()=>pick("Lust")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Sloth"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Sloth_big.webp")} alt="Sloth" onClick={()=>pick("Sloth")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Gluttony"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Gluttony_big.webp")} alt="Gluttony" onClick={()=>pick("Gluttony")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Gloom"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Gloom_big.webp")} alt="Gloom" onClick={()=>pick("Gloom")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Pride"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Pride_big.webp")} alt="Pride" onClick={()=>pick("Pride")}/>
        <img className={`sin-affinity-input-option ${activeSin==="Envy"?"active":""}`} src={staticImageUrl("/Images/sin-affinity/affinity_Envy_big.webp")} alt="Envy" onClick={()=>pick("Envy")}/>
        <div className={`sin-affinity-input-option ${activeSin==="None"?"active":""}`} onClick={()=>pick("None")}>None</div>
    </div>
}