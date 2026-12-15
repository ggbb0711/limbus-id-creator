import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import TipTapEditor from './TipTapEditor'
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { customEffectHtml, replaceKeywordsAsNodes } from 'features/cardCreator/utils/keywords/keywords'
import { baseStatusEffect } from 'features/cardCreator/utils/keywords/BaseStatusEffect'

const fanatic = createCustomEffect({ name: 'Fanatic', effect: '<p>Skill Final Power +X</p>' })
const content = `<p>Gain <span data-status-effect="${customEffectHtml(fanatic).replace(/"/g, '&quot;')}">${customEffectHtml(fanatic)}</span> now</p>`

async function statusChip(name: string) {
    return within(await screen.findByRole('textbox', { name: 'Effect' })).findByText(name)
}

function renderEditor() {
    return render(<StatusEffectPopupProvider customEffects={[fanatic]}>
        <span id="effect-label">Effect</span>
        <TipTapEditor inputId="effect" content={content} changeHandler={jest.fn()} matchList={{}}/>
    </StatusEffectPopupProvider>)
}

describe('TipTapEditor status effect popup', () => {
    it('opens the popup when a custom effect in the editor is clicked', async () => {
        renderEditor()
        const status = await statusChip('Fanatic')

        fireEvent.click(status)

        expect(screen.getByRole('dialog', { name: 'Fanatic' })).toHaveTextContent('Skill Final Power +X')
    })

    it('closes the popup when typing in the editor', async () => {
        renderEditor()
        const status = await statusChip('Fanatic')
        fireEvent.click(status)

        fireEvent.keyDown(screen.getByRole('textbox', { name: 'Effect' }), { key: 'a' })

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('does not open the popup when plain text is clicked', async () => {
        renderEditor()
        const text = await screen.findByText(/now/)

        fireEvent.click(text)

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
})

describe('TipTapEditor paste', () => {
    async function pasteInto(data: Record<string, string>, matchList: Record<string, string> = baseStatusEffect) {
        const changeHandler = jest.fn()
        render(<><span id="effect-label">Effect</span><TipTapEditor inputId="effect" content="<p></p>" changeHandler={changeHandler} matchList={matchList}/></>)
        const editable = await screen.findByRole('textbox', { name: 'Effect' })
        fireEvent.paste(editable, { clipboardData: { getData: (type: string) => data[type] ?? '', types: Object.keys(data) } })
        return changeHandler.mock.calls.at(-1)?.[0] as string
    }

    it('restores copied status effects as styled nodes', async () => {
        const html = await pasteInto({
            'text/html': replaceKeywordsAsNodes('<p>Inflict 3 [burn]</p>', baseStatusEffect),
            'text/plain': 'Inflict 3 Burn',
        })

        expect(html).toBe('<p>Inflict 3 <span data-status-effect="base:burn" data-name="Burn"></span></p>')
    })

    it.each([
        ['the card preview', `<span data-status-effect="base:burn">${baseStatusEffect.burn}</span>`],
        ['another editor', `<span data-status-effect="base:burn" contenteditable="false">${baseStatusEffect.burn}</span>`],
    ])('pastes a status effect copied from %s back as its id', async (_, chip) => {
        const html = await pasteInto({ 'text/html': `<p>Inflict ${chip}</p>`, 'text/plain': 'Inflict Burn' })

        expect(html).toBe('<p>Inflict <span data-status-effect="base:burn" data-name="Burn"></span></p>')
    })

    it('restores a status effect copied from another editor as its saved id span', async () => {
        const html = await pasteInto({ 'text/html': '<p>Inflict <span data-status-effect="base:burn" data-name="Burn"></span></p>', 'text/plain': 'Inflict Burn' })

        expect(html).toBe('<p>Inflict <span data-status-effect="base:burn" data-name="Burn"></span></p>')
    })

    it('keeps a custom keyword named like a status effect as its own inline chip', async () => {
        const keywordChip = '<span class="center-element" contenteditable="false" style="color:red">Burn</span>'
        const html = await pasteInto({ 'text/plain': 'Inflict [burn]' }, { ...baseStatusEffect, burn: keywordChip })

        expect(html).not.toContain('base:burn')
        expect(html).toContain('Burn')
    })

    it('pastes unknown status effects as their name', async () => {
        const other = customEffectHtml(createCustomEffect({ name: 'Other Effect' }))
        const html = await pasteInto({ 'text/html': `<p>Gain ${other}</p>`, 'text/plain': 'Gain Other Effect' }, {})

        expect(html).toBe('<p>Gain Other Effect</p>')
    })

    it('keeps plain text pastes as plain text', async () => {
        const html = await pasteInto({ 'text/html': '<p><b>Bold</b> text</p>', 'text/plain': 'Bold text' })

        expect(html).toBe('<p>Bold text</p>')
    })
})

describe('TipTapEditor copy', () => {
    it('copies status effects with their chip html and name', async () => {
        render(<><span id="effect-label">Effect</span><TipTapEditor inputId="effect" content='<p>Inflict <span data-status-effect="base:burn" data-name="Burn"></span></p>' changeHandler={jest.fn()} matchList={baseStatusEffect}/></>)
        const editable = await screen.findByRole('textbox', { name: 'Effect' })
        await within(editable).findByText('Burn')
        editable.focus()
        window.getSelection()!.selectAllChildren(editable)
        document.dispatchEvent(new Event('selectionchange'))
        const data: Record<string, string> = {}

        fireEvent.copy(editable, { clipboardData: { clearData: jest.fn(), setData: (type: string, value: string) => { data[type] = value } } })

        expect(data['text/plain']).toBe('Inflict Burn')
        const copied = document.createElement('template')
        copied.innerHTML = data['text/html']
        const chip = copied.content.querySelector('[data-status-effect="base:burn"]')
        expect(chip?.textContent).toBe('Burn')
        expect(chip?.querySelector('[contenteditable="false"]')).not.toBeNull()
    })
})
