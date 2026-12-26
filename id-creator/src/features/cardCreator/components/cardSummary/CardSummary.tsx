import React, { ReactElement, ReactNode } from "react";
import IdHeader from "features/cardCreator/components/card/components/cardHeader/IdHeader";
import EgoHeader from "features/cardCreator/components/card/components/cardHeader/EgoHeader";
import SinnerStats from "features/cardCreator/components/card/components/sinnerStats/SinnerStats";
import SinCost from "features/cardCreator/components/card/components/sinCost/SinCost";
import SinResistant from "features/cardCreator/components/card/components/sinResistant/SinResistant";
import OffenseSinnerSkill from "features/cardCreator/components/card/sections/offenseSinnerSkill/OffenseSinnerSkill";
import DefenseSinnerSkill from "features/cardCreator/components/card/sections/defenseSinnerSkill/DefenseSinnerSkill";
import PassiveSinnerSkill from "features/cardCreator/components/card/sections/passiveSinnerSkill/PassiveSinnerSkill";
import CustomSinnerEffect from "features/cardCreator/components/card/sections/customSinnerEffect/CustomSinnerEffect";
import MentalSinnerEffect from "features/cardCreator/components/card/sections/mentalSinnerEffect/MentalSinnerEffect";
import { SkillDetail, isSkillType } from "features/cardCreator/types/SkillDetail";
import { IIdInfo } from "features/cardCreator/types/IIdInfo";
import { IEgoInfo } from "features/cardCreator/types/IEgoInfo";
import Tabs, { Tab } from "components/ui/tabs/Tabs";
import { StatusEffectPopupProvider } from "features/cardCreator/contexts/StatusEffectPopupContext";
import SummarySplashArt from "./SummarySplashArt";
import "./CardSummary.css";
import { staticImageUrl } from "utils/image/staticImageUrl";
import { findPage, viewPage } from "features/cardCreator/utils/card/pages";
import { ICardPage } from "features/cardCreator/types/ICardPage";

function renderSkill(skill: SkillDetail): ReactElement {
    switch (skill.type) {
        case "OffenseSkill": return <OffenseSinnerSkill key={skill.inputId} offenseSkill={skill}/>
        case "DefenseSkill": return <DefenseSinnerSkill key={skill.inputId} defenseSkill={skill}/>
        case "PassiveSkill": return <PassiveSinnerSkill key={skill.inputId} passiveSkill={skill}/>
        case "CustomEffect": return <CustomSinnerEffect key={skill.inputId} customEffect={skill}/>
        case "MentalEffect": return <MentalSinnerEffect key={skill.inputId} mentalEffect={skill}/>
    }
}

const TAB_GROUPS: { id: string, label: string, types: SkillDetail["type"][] }[] = [
    { id: "skills", label: "Skills", types: ["OffenseSkill", "DefenseSkill"] },
    { id: "passives", label: "Passives", types: ["PassiveSkill"] },
    { id: "effects", label: "Effects", types: ["CustomEffect", "MentalEffect"] },
]

function SummaryHeader({ name, sinnerColor, sinnerIcon, children }: { name: string, sinnerColor: string, sinnerIcon: string, children: ReactNode }): ReactElement {
    return <div className="card-summary-header" style={{ borderColor: sinnerColor }}>
        {children}
        {sinnerIcon && <img className="card-summary-sinner-icon" src={staticImageUrl(sinnerIcon)} alt={`${name} sinner icon`} />}
    </div>
}

function IdentityTop({ info, name, page }: { info: IIdInfo, name: string, page: ICardPage }): ReactElement {
    return <>
        <SummaryHeader name={name} sinnerColor={info.sinnerColor} sinnerIcon={info.sinnerIcon}>
            <IdHeader title={info.title} name={info.name} sinnerColor={info.sinnerColor} rarity={info.rarity} traits={info.traits ?? []}/>
        </SummaryHeader>
        {info.splashArt && <SummarySplashArt type="Identity" name={name} splashArt={info.splashArt} splashArtScale={page.splashArtScale} splashArtTranslation={page.splashArtTranslation}/>}
        <div className="card-summary-stats">
            <SinnerStats minSpeed={info.minSpeed} maxSpeed={info.maxSpeed} hp={info.hp} staggerResist={info.staggerResist} defenseLevel={info.defenseLevel}
                slashResistant={info.slashResistant} pierceResistant={info.pierceResistant} bluntResistant={info.bluntResistant} sinnerColor={info.sinnerColor}/>
        </div>
    </>
}

function EgoTop({ info, name, page }: { info: IEgoInfo, name: string, page: ICardPage }): ReactElement {
    return <>
        <SummaryHeader name={name} sinnerColor={info.sinnerColor} sinnerIcon={info.sinnerIcon}>
            <EgoHeader title={info.title} name={info.name} egoLevel={info.egoLevel} sanityCost={info.sanityCost} sinnerColor={info.sinnerColor}/>
        </SummaryHeader>
        {info.splashArt && <SummarySplashArt type="Ego" name={name} splashArt={info.splashArt} splashArtScale={page.splashArtScale} splashArtTranslation={page.splashArtTranslation}/>}
        <div className="card-summary-stats ego">
            <SinCost sinCost={info.sinCost}/>
            <SinResistant sinResistant={info.sinResistant}/>
        </div>
    </>
}

export type SummaryCard =
    | { type: "Identity", info: IIdInfo }
    | { type: "Ego", info: IEgoInfo }

export const summaryCardName = ({ type, info }: SummaryCard): string => [info.title, info.name].filter(Boolean).join(" ") || type

export const summaryCardAlt = (card: SummaryCard, author: string): string =>
    `${summaryCardName(card)} custom ${card.type === "Ego" ? "E.G.O" : "Identity"} card by ${author}`

export default function CardSummary({ card, pageId }: { card: SummaryCard, pageId?: string | null }): ReactElement {
    const { info } = card
    const name = summaryCardName(card)
    const page = findPage(info, pageId)
    const skills = page.isPreview ? [] : viewPage(info, page).pageSkills
    const tabs: Tab[] = TAB_GROUPS
        .map(group => ({ ...group, skills: skills.filter(skill => group.types.includes(skill.type)) }))
        .filter(group => group.skills.length > 0)
        .map(group => ({ id: group.id, label: group.label, panel: <div className="card-summary-skill-list">{group.skills.map(renderSkill)}</div> }))

    return <StatusEffectPopupProvider customEffects={info.skillDetails.filter(isSkillType("CustomEffect"))}>
        <section className="card-summary" aria-label={name}>
            {card.type === "Identity" ? <IdentityTop info={card.info} name={name} page={page}/> : <EgoTop info={card.info} name={name} page={page}/>}
            {tabs.length > 0 && <Tabs className="card-summary-tabs" tabs={tabs} label={`${name} details`}/>}
        </section>
    </StatusEffectPopupProvider>
}
