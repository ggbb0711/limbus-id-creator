import React, { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { makeStore } from 'stores/AppStore'
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import LeftPanel, { LeftTab } from './LeftPanel'
import RightPanel from './RightPanel'

beforeAll(() => {
    Object.defineProperty(window, 'ResizeObserver', { writable: true, value: class { observe() {} unobserve() {} disconnect() {} } })
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function withStore(children: React.ReactNode, store = makeStore()) {
    return render(<Provider store={store}><CardEditorContext.Provider value={idEditor}>{children}</CardEditorContext.Provider></Provider>)
}

function Left({ onClose = jest.fn(), onSelectSkill = jest.fn() }) {
    const [tab, setTab] = useState(LeftTab.General)
    return <LeftPanel tab={tab} onTab={setTab} onClose={onClose} selectedIndex={-1} onSelectSkill={onSelectSkill}/>
}

describe('LeftPanel', () => {
    it('switches between general, skills and page config', () => {
        withStore(<Left/>)
        expect(screen.getByRole('tab', { name: 'General & Stats' })).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument()
        fireEvent.click(screen.getByRole('tab', { name: 'Skills' }))
        expect(screen.getByRole('searchbox', { name: /Search skills/ })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('tab', { name: 'Page Config' }))
        expect(screen.getByText('Changes here apply to Page 1 only.')).toBeInTheDocument()
        expect(screen.queryByLabelText(/Title/)).not.toBeInTheDocument()
    })

    it('closes', () => {
        const onClose = jest.fn()
        withStore(<Left onClose={onClose}/>)
        fireEvent.click(screen.getByRole('button', { name: 'Close the editor panel' }))
        expect(onClose).toHaveBeenCalled()
    })
})

describe('RightPanel', () => {
    it('asks to pick a skill when none is selected', () => {
        withStore(<RightPanel index={-1} onClose={jest.fn()}/>)
        expect(screen.getByText('Pick a skill in the Skills tab or click one on the card.')).toBeInTheDocument()
    })

    it('shows the selected skill form with the pages it is seen on', () => {
        const store = makeStore()
        store.dispatch(idEditor.pageActions.addPage())
        withStore(<RightPanel index={0} onClose={jest.fn()}/>, store)
        expect(screen.getByRole('checkbox', { name: 'Show on Page 2' })).toBeChecked()
        expect(screen.getByRole('button', { name: 'Page 2' })).toBeInTheDocument()
        expect(screen.getByRole('checkbox', { name: 'Shorten on Page 2' })).not.toBeChecked()
    })
})
