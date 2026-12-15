import React from "react";
import { DropDownOption } from "components/ui/dropDown/DropDown";
import "./EgoLevelDropDown.css"
import { EGO_LEVELS, EgoLevel } from "features/cardCreator/constants";
import { staticImageUrl } from "utils/image/staticImageUrl";

const iconFor = (level: EgoLevel) => level === "UNDEFINED" ? "/Images/ego-level/undef.webp" : `/Images/ego-level/${level}_Level.webp`

export const EGO_LEVEL_OPTIONS: DropDownOption<EgoLevel>[] = EGO_LEVELS.map(level => ({
    value: level,
    el: <div>
        <img className="ego-level-drop-down-icon" src={staticImageUrl(iconFor(level))} alt={`${level === "UNDEFINED" ? "Undefined" : level} E.G.O level`} />
    </div>,
}))
