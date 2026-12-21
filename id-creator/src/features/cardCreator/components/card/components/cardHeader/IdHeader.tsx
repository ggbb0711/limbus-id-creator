import React, { ReactElement } from "react";
import "./CardHeader.css"
import { TraitTagValue } from "features/cardCreator/types/IIdInfo";
import { CardLayout } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";

interface IdHeaderProps {
    title: string
    name: string
    sinnerColor: string
    rarity: string
    traits: TraitTagValue[]
    cardLayout?: CardLayout
}

const rarityAlt = (src: string) => {
    const rank = src.match(/IDNumber(\d)/)?.[1]
    return rank ? `Rarity ${rank}` : "Rarity"
}

export default function IdHeader({title, name, sinnerColor, rarity, traits, cardLayout = "Horizontal"}: IdHeaderProps):ReactElement{
    return(
        <div className="header-container">
            <div className="title-traits-row">
                <div className="title-field" style={{background:sinnerColor}}>
                    <p>{title}</p>
                </div>
                {traits.length > 0 && cardLayout === "Horizontal" && (
                    <div className="traits-container">
                        {traits.map((trait, i) => (
                            <span key={i} className={`trait-badge ${trait.crossed?"crossed":""}`}>{trait.value}</span>
                        ))}
                    </div>
                )}
            </div>
            <div className="center-element">
                {cardLayout === "Vertical" && <img className="sinner-rarity-icon" src={staticImageUrl(rarity)} alt={rarityAlt(rarity)} />}
                <div className="name-field" style={{background:sinnerColor}}>
                    <p>{name}</p>
                </div>
                {cardLayout === "Horizontal" && <img className="sinner-rarity-icon" src={staticImageUrl(rarity)} alt={rarityAlt(rarity)} />}
            </div>
            <div className="center-element">
                {traits.length > 0 && cardLayout === "Vertical" && (
                    <div className="traits-container">
                        {traits.map((trait, i) => (
                            <span key={i} className={`trait-badge ${trait.crossed?"crossed":""}`}>{trait.value}</span>
                        ))}
                    </div>
                )}
            </div>

        </div>
    )
}
