import React, { ComponentType, ReactElement } from "react"
import { SkillOfType } from "features/cardCreator/types/SkillDetail"
import { SkillType } from "features/cardCreator/types/SkillTypes"
import { SkillDisplay } from "features/cardCreator/constants"
import OffenseSinnerSkill from "features/cardCreator/components/card/sections/offenseSinnerSkill/OffenseSinnerSkill"
import DefenseSinnerSkill from "features/cardCreator/components/card/sections/defenseSinnerSkill/DefenseSinnerSkill"
import PassiveSinnerSkill from "features/cardCreator/components/card/sections/passiveSinnerSkill/PassiveSinnerSkill"
import CustomSinnerEffect from "features/cardCreator/components/card/sections/customSinnerEffect/CustomSinnerEffect"
import MentalSinnerEffect from "features/cardCreator/components/card/sections/mentalSinnerEffect/MentalSinnerEffect"
import InputOffenseSkillPage from "features/cardCreator/components/inputTab/inputOffenseSkillPage/InputOffenseSkillPage"
import InputDefenseSkillPage from "features/cardCreator/components/inputTab/inputDefenseSkillPage/InputDefenseSkillPage"
import InputPassivePage from "features/cardCreator/components/inputTab/inputPassivePage/InputPassivePage"
import InputCustomEffectPage from "features/cardCreator/components/inputTab/inputCustomEffectPage/InputCustomEffectPage"
import InputMentalEffect from "features/cardCreator/components/inputTab/inputMentalEffect/InputMentalEffect"

export interface SkillInputPageProps {
    index: number
}

export interface SkillView<K extends SkillType> {
    renderCard(skill: SkillOfType<K>, display?: SkillDisplay): ReactElement
    InputPage: ComponentType<SkillInputPageProps>
}

export const SKILL_VIEWS = {
    OffenseSkill: {
        renderCard: (skill, display) => <OffenseSinnerSkill offenseSkill={skill} display={display}/>,
        InputPage: InputOffenseSkillPage,
    },
    DefenseSkill: {
        renderCard: (skill, display) => <DefenseSinnerSkill defenseSkill={skill} display={display}/>,
        InputPage: InputDefenseSkillPage,
    },
    PassiveSkill: {
        renderCard: (skill, display) => <PassiveSinnerSkill passiveSkill={skill} display={display}/>,
        InputPage: InputPassivePage,
    },
    CustomEffect: {
        renderCard: (skill, display) => <CustomSinnerEffect customEffect={skill} display={display}/>,
        InputPage: InputCustomEffectPage,
    },
    MentalEffect: {
        renderCard: (skill, display) => <MentalSinnerEffect mentalEffect={skill} display={display}/>,
        InputPage: InputMentalEffect,
    },
} satisfies { [K in SkillType]: SkillView<K> }

export const getSkillView = (type: SkillType): SkillView<SkillType> => SKILL_VIEWS[type]
