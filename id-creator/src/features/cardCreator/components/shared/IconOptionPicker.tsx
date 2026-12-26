import React, { ReactElement } from "react"
import { IconOption } from "features/cardCreator/constants"
import { staticImageUrl } from "utils/image/staticImageUrl"
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext"

interface IconOptionPickerProps<T extends IconOption> {
    options: readonly T[]
    active: string
    onSelect: (option: T) => void
    containerClassName: string
    optionClassName: string
}

export default function IconOptionPicker<T extends IconOption>({ options, active, onSelect, containerClassName, optionClassName }: IconOptionPickerProps<T>): ReactElement {
    const readOnly = useReadOnly()
    return <div className={`${containerClassName} ${readOnly ? "icon-option-picker-read-only" : ""}`}>
        {options.map(option =>
            <img key={option.src} onClick={readOnly ? undefined : () => onSelect(option)} className={`${optionClassName} ${active === option.src ? "active" : ""}`} src={staticImageUrl(option.src)} alt={option.alt} />
        )}
    </div>
}
