import React, { useState } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import EffectEditorField from './EffectEditorField'
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext'
import { ICustomEffect, createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { customEffectHtml } from 'features/cardCreator/utils/keywords/keywords'

const cradle = createCustomEffect({ inputId: 'cradle', name: 'Crimson Cradle', customImg: '/cradle.webp' })
const savedId = (name: string) => `<span data-status-effect="ce:cradle" data-name="${name}"></span>`

function EffectFieldWithState({ initial, effects, onChange }: { initial: string, effects: ICustomEffect[], onChange: jest.Mock }) {
    const [content, setContent] = useState(initial)
    return <StatusEffectPopupProvider customEffects={effects}>
        <EffectEditorField label="Effect" inputId="effect" content={content} onChange={html => { setContent(html); onChange(html) }}
            matchList={{ crimson_cradle: customEffectHtml(effects[0]) }}/>
    </StatusEffectPopupProvider>
}

const editor = () => screen.findByRole('textbox', { name: 'Effect' })

async function paste(text: string) {
    fireEvent.paste(await editor(), { clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : ''), types: ['text/plain'] } })
}

describe('EffectEditorField', () => {
    it('shows a saved status effect id as the full status effect', async () => {
        render(<EffectFieldWithState initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[cradle]} onChange={jest.fn()}/>)

        const chip = await within(await editor()).findByText('Crimson Cradle')

        expect(chip.querySelector('img')).toHaveAttribute('src', cradle.customImg)
    })

    it('saves inserted status effects as ids without their images', async () => {
        const onChange = jest.fn()
        render(<EffectFieldWithState initial="<p></p>" effects={[cradle]} onChange={onChange}/>)

        await paste('Gain [crimson_cradle]')

        await waitFor(() => expect(onChange.mock.lastCall?.[0]).toContain(savedId('Crimson Cradle')))
        expect(onChange.mock.lastCall[0]).not.toContain(cradle.customImg)
    })

    it('shows the new name of a renamed effect without editing the saved text', async () => {
        const onChange = jest.fn()
        const { rerender } = render(<EffectFieldWithState initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[cradle]} onChange={onChange}/>)

        rerender(<EffectFieldWithState initial="" effects={[{ ...cradle, name: 'Scarlet Cradle' }]} onChange={onChange}/>)

        expect(await within(await editor()).findByText('Scarlet Cradle')).toBeInTheDocument()
        expect(onChange).not.toHaveBeenCalled()
    })

    it('shows a deleted effect by its last known name and keeps its id', async () => {
        const onChange = jest.fn()
        render(<EffectFieldWithState initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[createCustomEffect({ inputId: 'other', name: 'Other' })]} onChange={onChange}/>)

        expect(await within(await editor()).findByText(/Crimson Cradle/)).toBeInTheDocument()
        await paste(' more')

        await waitFor(() => expect(onChange.mock.lastCall?.[0]).toContain('more'))
        expect(onChange.mock.lastCall[0]).toContain(savedId('Crimson Cradle'))
    })
})
