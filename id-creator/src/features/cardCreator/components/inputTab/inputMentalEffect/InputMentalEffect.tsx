import { IMentalEffect } from "features/cardCreator/types/skills/mentalEffect/IMentalEffect";
import React, { ReactElement } from "react";
import "../InputPage.css"
import AccordionSection from "components/ui/accordionSection/AccordionSection";
import SkillPageShell from "features/cardCreator/components/shared/SkillPageShell";
import EffectEditorField from "features/cardCreator/components/shared/EffectEditorField";
import { useSkillForm } from "features/cardCreator/hooks/useSkillForm";

export default function InputMentalEffect({ index, collapsePage }: { index: number, collapsePage: () => void }): ReactElement {
    const { register, setValue, watch, actions, keyWordList } = useSkillForm<IMentalEffect>(index)
    const inputId = watch("inputId")
    const effect = watch("effect")

    return <SkillPageShell collapsePage={collapsePage} actions={actions}>
        <AccordionSection title="Effect Info">
            <div className="input-group-container">
                <div className="input-container">
                    <label className="input-label" htmlFor={`name_${inputId}`}>Effect name:</label>
                    <input className="input block" type="text" id={`name_${inputId}`} {...register("name")} />
                </div>
            </div>
            <EffectEditorField label="Mental effect:" inputId={`effect_${inputId}`} content={effect}
                onChange={(html) => setValue("effect", html)} matchList={keyWordList}/>
        </AccordionSection>
    </SkillPageShell>
}
