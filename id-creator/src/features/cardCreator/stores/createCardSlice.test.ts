import { createSlice } from '@reduxjs/toolkit'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { createCardReducers, createCardState } from './createCardSlice'
import { SaveLocation } from 'features/cardCreator/constants'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { hashCard } from 'features/cardCreator/utils/save/hashCard'
import { makeStore } from 'stores/AppStore'
import { clearCredentials, setCredentials } from 'stores/slices/AuthSlice'

const slice = createSlice({
    name: 'test',
    initialState: createCardState(createIdInfo()),
    reducers: createCardReducers(createIdInfo, { maxSkills: 2 }),
})
const { actions, reducer } = slice
const initial = () => slice.getInitialState()

const withSkills = (...ids: string[]) =>
    createCardState(createIdInfo({ skillDetails: ids.map(inputId => createOffenseSkill({ inputId })) }))
const ids = (state: ReturnType<typeof initial>) => state.value.skillDetails.map(skill => skill.inputId)

describe('createCardReducers', () => {
    it('starts with loadId 0', () => {
        expect(initial().loadId).toBe(0)
    })

    it('loadInfo replaces the value and bumps loadId', () => {
        const info = createIdInfo({ title: 'Loaded' })
        const state = reducer(initial(), actions.loadInfo(info))
        expect(state.value.title).toBe('Loaded')
        expect(state.loadId).toBe(1)
    })

    it('setInfo replaces the value without bumping loadId', () => {
        const state = reducer(initial(), actions.setInfo(createIdInfo({ title: 'Typed' })))
        expect(state.value.title).toBe('Typed')
        expect(state.loadId).toBe(0)
    })

    it('resetInfo restores defaults and bumps loadId', () => {
        const dirty = reducer(initial(), actions.setInfo(createIdInfo({ title: 'Dirty' })))
        const state = reducer(dirty, actions.resetInfo())
        expect(state.value.title).toBe(createIdInfo().title)
        expect(state.loadId).toBe(1)
    })

    it('updateField changes a single field', () => {
        const state = reducer(initial(), actions.updateField('rarity', '/Images/rarity/3.webp'))
        expect(state.value.rarity).toBe('/Images/rarity/3.webp')
        expect(state.value.title).toBe(createIdInfo().title)
    })

    it('addSkill stops at maxSkills', () => {
        let state = withSkills()
        for (let i = 0; i < 3; i++) state = reducer(state, actions.addSkill(createPassiveSkill()))
        expect(state.value.skillDetails).toHaveLength(2)
    })

    it('updateSkill replaces the skill at an index', () => {
        const replacement = createPassiveSkill({ inputId: 'p' })
        const state = reducer(withSkills('a', 'b'), actions.updateSkill({ index: 1, skill: replacement }))
        expect(state.value.skillDetails[1]).toEqual(replacement)
    })

    it('deleteSkill removes by inputId', () => {
        expect(ids(reducer(withSkills('a', 'b'), actions.deleteSkill('a')))).toEqual(['b'])
    })

    it('deleteSkill ignores an unknown id', () => {
        expect(ids(reducer(withSkills('a', 'b'), actions.deleteSkill('z')))).toEqual(['a', 'b'])
    })

    it('moveSkill moves forward and backward', () => {
        const big = createSlice({
            name: 'big',
            initialState: createCardState(createIdInfo()),
            reducers: createCardReducers(createIdInfo, { maxSkills: 10 }),
        })
        const start = createCardState(createIdInfo({ skillDetails: ['a', 'b', 'c'].map(inputId => createOffenseSkill({ inputId })) }))
        const forward = big.reducer(start, big.actions.moveSkill({ fromId: 'a', toId: 'c' }))
        expect(forward.value.skillDetails.map(s => s.inputId)).toEqual(['b', 'c', 'a'])
        const backward = big.reducer(start, big.actions.moveSkill({ fromId: 'c', toId: 'a' }))
        expect(backward.value.skillDetails.map(s => s.inputId)).toEqual(['c', 'a', 'b'])
    })

    it('moveSkill leaves the list alone when an id is missing', () => {
        expect(ids(reducer(withSkills('a', 'b'), actions.moveSkill({ fromId: 'a', toId: 'z' })))).toEqual(['a', 'b'])
    })
})

describe('active save and unsaved state', () => {
    const save = { id: 's1', name: 'Save', saveTime: 'T1', userId: 'me' }
    const logIn = (store: ReturnType<typeof makeStore>, id = 'me') =>
        store.dispatch(setCredentials({ accessToken: 't', user: { id, userEmail: '', userName: '', userIcon: '' } }))
    const makeLoggedInStore = () => {
        const store = makeStore()
        logIn(store)
        return store
    }

    it('shows a cloud save only to the user it belongs to', () => {
        const store = makeStore()
        store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, save))
        const activeId = () => idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.id
        expect(activeId()).toBeUndefined()
        logIn(store, 'other')
        expect(activeId()).toBeUndefined()
        logIn(store)
        expect(activeId()).toBe('s1')
        store.dispatch(clearCredentials())
        expect(activeId()).toBeUndefined()
    })

    it('is not unsaved without an active save, even after edits', () => {
        const store = makeLoggedInStore()
        store.dispatch(idEditor.updateBaseField('title', 'Edited'))
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
    })

    it('becomes unsaved after an edit to a loaded save and clears after saving', () => {
        const store = makeLoggedInStore()
        store.dispatch(idEditor.loadSave(createIdInfo({ title: 'Loaded' }), SaveLocation.Cloud, save))
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toMatchObject(save)

        store.dispatch(idEditor.updateBaseField('title', 'Edited'))
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(true)

        store.dispatch(idEditor.markSaved({ location: SaveLocation.Cloud, save, savedHash: hashCard(idEditor.selectInfo(store.getState())) }))
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
    })

    it('keeps one active save per location and clears both on reset', () => {
        const store = makeLoggedInStore()
        store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Local, { id: 'l1', name: 'Local' }))
        store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, save))
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Local)?.id).toBe('l1')

        store.dispatch(idEditor.reset())

        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Local)).toBeNull()
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toBeNull()
    })

    it('renames and forgets only the matching active save', () => {
        const store = makeLoggedInStore()
        store.dispatch(idEditor.loadSave(createIdInfo(), SaveLocation.Cloud, save))
        store.dispatch(idEditor.renameActiveSave({ location: SaveLocation.Cloud, id: 'other', name: 'X' }))
        store.dispatch(idEditor.forgetActiveSave({ location: SaveLocation.Cloud, id: 'other' }))
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.name).toBe('Save')

        store.dispatch(idEditor.renameActiveSave({ location: SaveLocation.Cloud, id: 's1', name: 'New' }))
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.name).toBe('New')
        store.dispatch(idEditor.forgetActiveSave({ location: SaveLocation.Cloud, id: 's1' }))
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toBeNull()
    })
})
