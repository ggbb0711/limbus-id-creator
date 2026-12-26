import React, { ReactElement, useRef } from "react";
import "./IdStatFields.css"
import { appConfig } from "config/env.client";
import { ReactTagsAPI } from "react-tag-autocomplete";
import AddIcon from "assets/icons/AddIcon";
import AccordionSection from "components/ui/accordionSection/AccordionSection";
import TraitInput from "./TraitInput";
import SinnerRarityIconInput from "../sinnerRarityInput/SinnerRarityInput";
import NumberField from "features/cardCreator/components/shared/NumberField";
import { DAMAGE_TYPES, DamageType } from "features/cardCreator/constants";
import { getResistTier } from "features/cardCreator/utils/card/getResistTier";
import { IIdInfo } from "features/cardCreator/types/IIdInfo";
import { StatFieldsProps } from "features/cardCreator/editors/CardEditorDefinition";
import { staticImageUrl } from "utils/image/staticImageUrl";
import { EditOnly, useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext";

const resistField = (damageType: DamageType) => `${damageType.toLowerCase()}Resistant` as "slashResistant" | "pierceResistant" | "bluntResistant"

const StatLabel = ({ icon, text }: { icon: string, text: string }) =>
    <><img className="stat-icon" src={staticImageUrl(icon)} alt="" /> <span>{text}</span></>

export function IdGeneralFields({ form }: StatFieldsProps<IIdInfo>): ReactElement {
    const { setValue, watch } = form
    const traits = watch("traits") ?? []
    const traitInputRef = useRef<ReactTagsAPI>(null)
    const maxTraits = appConfig.limits.card.maxTraits
    const readOnly = useReadOnly()

    return <>
        <div>
            <p>Pick the sinner rarity: </p>
            <SinnerRarityIconInput/>
        </div>
        <div className="input-group-container">
            <div className="input-container">
                <label className="input-label" htmlFor="traits-input">Traits: ({traits.length}/{maxTraits})</label>
                <div className="trait-input-row">
                    <TraitInput
                        id="traits"
                        apiRef={traitInputRef}
                        value={traits}
                        onChange={(newTags) => setValue("traits", newTags)}
                        maxTags={maxTraits}
                        placeholder="Add trait..."
                        disabled={readOnly}
                    />
                    <EditOnly>
                        <button type="button" className="main-button trait-add-btn" onClick={() => traitInputRef.current?.select()} disabled={traits.length >= maxTraits} aria-label="Add trait">
                            <AddIcon/>
                        </button>
                    </EditOnly>
                </div>
            </div>
        </div>
    </>
}

export function IdStatsSection({ form, registerNumber }: StatFieldsProps<IIdInfo>): ReactElement {
    const { register, watch } = form
    return <AccordionSection title="Sinner Stats">
        <div className="input-group-container">
            <NumberField<IIdInfo> name="minSpeed" registerNumber={registerNumber} inputClassName="stat-page-input-border"
                label={<StatLabel icon="/Images/stat/stat_speed.webp" text="Speed from"/>}/>
            <NumberField<IIdInfo> name="maxSpeed" registerNumber={registerNumber} inputClassName="stat-page-input-border"
                label={<StatLabel icon="/Images/stat/stat_speed.webp" text="Speed to"/>}/>
        </div>
        <div className="input-group-container">
            <NumberField<IIdInfo> name="hp" registerNumber={registerNumber} inputClassName="stat-page-input-border"
                label={<StatLabel icon="/Images/stat/stat_hp.webp" text="Health"/>}/>
        </div>
        <div className="input-group-container">
            <NumberField<IIdInfo> name="defenseLevel" registerNumber={registerNumber} inputClassName="stat-page-input-border"
                label={<StatLabel icon="/Images/stat/stat_def.webp" text="Defense"/>}/>
        </div>
        <div className="input-group-container">
            <div className="input-container">
                <label htmlFor="staggerResist" className="input-label">Stagger Threshold:</label>
                <input type="text" className="input stat-page-input-border" id="staggerResist" {...register("staggerResist")}/>
            </div>
        </div>
        {DAMAGE_TYPES.map(damageType => {
            const field = resistField(damageType)
            const tier = getResistTier(watch(field))
            return <div className="input-group-container" key={damageType}>
                <NumberField<IIdInfo> name={field} registerNumber={registerNumber} inputClassName="stat-page-input-border" style={{ color: tier.color }}
                    label={<>
                        <img className="stat-icon" src={staticImageUrl(`/Images/attack/attackt_${damageType}.webp`)} alt="" />
                        <span>{damageType} resist (<span style={{ color: tier.color }}>{tier.label}</span>):</span>
                    </>}/>
            </div>
        })}
    </AccordionSection>
}
