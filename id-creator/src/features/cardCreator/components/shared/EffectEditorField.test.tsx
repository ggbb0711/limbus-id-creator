import React, { useState } from 'react'
import { fireEvent, render, waitFor } from '@testing-library/react'
import EffectEditorField from './EffectEditorField'
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext'
import { ICustomEffect, createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { customEffectHtml } from 'features/cardCreator/utils/keywords/keywords'

const cradle = createCustomEffect({ inputId: 'cradle', name: 'Crimson Cradle', customImg: '/cradle.webp' })
const savedId = (name: string) => `<span data-status-effect="ce:cradle" data-name="${name}"></span>`

function Field({ initial, effects, onChange }: { initial: string, effects: ICustomEffect[], onChange: jest.Mock }) {
    const [content, setContent] = useState(initial)
    return <StatusEffectPopupProvider customEffects={effects}>
        <EffectEditorField label="Effect" inputId="effect" content={content} onChange={html => { setContent(html); onChange(html) }}
            matchList={{ crimson_cradle: customEffectHtml(effects[0]) }}/>
    </StatusEffectPopupProvider>
}

async function typeIn(container: HTMLElement, text: string) {
    const editable = await waitFor(() => {
        const node = container.querySelector('.tiptap')
        expect(node).not.toBeNull()
        return node!
    })
    fireEvent.paste(editable, { clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : ''), types: ['text/plain'] } })
}

describe('EffectEditorField', () => {
    it('shows a saved status effect id as the full status effect', async () => {
        const { container } = render(<Field initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[cradle]} onChange={jest.fn()}/>)

        await waitFor(() => expect(container.querySelector('.tiptap img.status-icon')).toHaveAttribute('src', cradle.customImg))
    })

    it('saves inserted status effects as ids without their images', async () => {
        const onChange = jest.fn()
        const { container } = render(<Field initial="<p></p>" effects={[cradle]} onChange={onChange}/>)

        await typeIn(container, 'Gain [crimson_cradle]')

        await waitFor(() => expect(onChange.mock.lastCall?.[0]).toContain(savedId('Crimson Cradle')))
        expect(onChange.mock.lastCall[0]).not.toContain('cradle.webp')
    })

    it('shows the new name of a renamed effect and saves it with its id', async () => {
        const onChange = jest.fn()
        const { container, rerender } = render(<Field initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[cradle]} onChange={onChange}/>)

        rerender(<Field initial="" effects={[{ ...cradle, name: 'Scarlet Cradle' }]} onChange={onChange}/>)

        await waitFor(() => expect(container.querySelector('.tiptap')).toHaveTextContent('Scarlet Cradle'))
        await waitFor(() => expect(onChange.mock.lastCall?.[0]).toBe(`<p>${savedId('Scarlet Cradle')}</p>`))
    })

    it('shows a deleted effect as its last known name and keeps its id', async () => {
        const onChange = jest.fn()
        const other = createCustomEffect({ inputId: 'other', name: 'Other' })
        const { container } = render(<Field initial={`<p>${savedId('Crimson Cradle')}</p>`} effects={[other]} onChange={onChange}/>)

        await waitFor(() => expect(container.querySelector('.tiptap')).toHaveTextContent('[Crimson Cradle]'))
        await typeIn(container, ' more')

        await waitFor(() => expect(onChange.mock.lastCall?.[0]).toContain('more'))
        expect(onChange.mock.lastCall[0]).toContain(savedId('Crimson Cradle'))
    })
})
