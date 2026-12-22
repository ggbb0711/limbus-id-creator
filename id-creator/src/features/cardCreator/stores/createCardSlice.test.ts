import { createSlice } from '@reduxjs/toolkit'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { createCardReducers, createCardState } from './createCardSlice'
import { createPage } from 'features/cardCreator/types/ICardPage'
import { MAX_PAGES } from 'features/cardCreator/constants'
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

    it('moveSkill leaves the list alone when an id is missing', () => {
        const state = reducer(withSkills('a', 'b'), actions.moveSkill({ fromId: 'a', toId: 'z' }))
        expect(pageOrder(state, 0)).toEqual(['a', 'b'])
    })
})

const big = createSlice({
    name: 'big',
    initialState: createCardState(createIdInfo()),
    reducers: createCardReducers(createIdInfo, { maxSkills: 10 }),
})
type State = ReturnType<typeof big.getInitialState>
const pageOrder = (state: State, page: number) => state.value.pages[page].skills.map(skill => skill.skillId)
const visible = (state: State, page: number) => state.value.pages[page].skills.filter(skill => !skill.hidden).map(skill => skill.skillId)
const twoPages = (...skillIds: string[]) => {
    const start = createCardState(createIdInfo({ skillDetails: skillIds.map(inputId => createOffenseSkill({ inputId })) }))
    return big.reducer(start, big.actions.addPage())
}
const apply = (state: State, ...list: Parameters<typeof big.reducer>[1][]) => list.reduce(big.reducer, state)

describe('pages', () => {
    it('shortening a skill or every skill only changes the open page', () => {
        const shortened = (state: State, page: number) => state.value.pages[page].skills.filter(skill => skill.shortened).map(skill => skill.skillId)
        const one = big.reducer(twoPages('a', 'b'), big.actions.setSkillShortened({ skillId: 'a', shortened: true }))
        expect([shortened(one, 0), shortened(one, 1)]).toEqual([[], ['a']])
        const all = big.reducer(one, big.actions.setAllShortened(true))
        expect([shortened(all, 0), shortened(all, 1)]).toEqual([[], ['a', 'b']])
        const none = big.reducer(all, big.actions.setAllShortened(false))
        expect(shortened(none, 1)).toEqual([])
    })

    it('a new page copies the open page settings and order with every skill visible, after the open page, and opens it', () => {
        const start = createCardState(createIdInfo({ skillDetails: ['a', 'b'].map(inputId => createOffenseSkill({ inputId })) }))
        const styled = apply(start,
            big.actions.updatePage('layout', 'Vertical'),
            big.actions.updatePage('width', 2000),
            big.actions.moveSkill({ fromId: 'a', toId: 'b' }),
            big.actions.setSkillHidden({ skillId: 'b', hidden: true }))
        const state = big.reducer(styled, big.actions.addPage())
        const [first, second] = state.value.pages
        expect(second).toMatchObject({ name: 'Page 2', layout: 'Vertical', width: 2000 })
        expect(second.id).not.toBe(first.id)
        expect(pageOrder(state, 1)).toEqual(['b', 'a'])
        expect(visible(state, 1)).toEqual(['b', 'a'])
        expect(state.pageId).toBe(second.id)
    })

    it('adding a skill shows it on the open page and hides it on the others', () => {
        const state = big.reducer(twoPages('a'), big.actions.addSkill(createPassiveSkill({ inputId: 'n' })))
        expect(visible(state, 1)).toEqual(['a', 'n'])
        expect(visible(state, 0)).toEqual(['a'])
        expect(pageOrder(state, 0)).toEqual(['a', 'n'])
    })

    it('page settings only change the open page', () => {
        const state = apply(twoPages('a'), big.actions.updatePage('height', 1500), big.actions.updatePage('splashArtScale', 2))
        expect(state.value.pages[1]).toMatchObject({ height: 1500, splashArtScale: 2 })
        expect(state.value.pages[0]).toMatchObject({ height: 1000, splashArtScale: 1 })
    })

    it('moving and hiding skills only change the open page', () => {
        const state = apply(twoPages('a', 'b', 'c'),
            big.actions.moveSkill({ fromId: 'a', toId: 'c' }),
            big.actions.setSkillHidden({ skillId: 'b', hidden: true }))
        expect(pageOrder(state, 1)).toEqual(['b', 'c', 'a'])
        expect(visible(state, 1)).toEqual(['c', 'a'])
        expect(visible(state, 0)).toEqual(['a', 'b', 'c'])
        expect(ids(state)).toEqual(['a', 'b', 'c'])
    })

    it('moveSkill moves forward and backward on the open page', () => {
        const start = createCardState(createIdInfo({ skillDetails: ['a', 'b', 'c'].map(inputId => createOffenseSkill({ inputId })) }))
        expect(pageOrder(big.reducer(start, big.actions.moveSkill({ fromId: 'a', toId: 'c' })), 0)).toEqual(['b', 'c', 'a'])
        expect(pageOrder(big.reducer(start, big.actions.moveSkill({ fromId: 'c', toId: 'a' })), 0)).toEqual(['c', 'a', 'b'])
    })

    it('deleting a skill removes it from every page', () => {
        const state = big.reducer(twoPages('a', 'b'), big.actions.deleteSkill('a'))
        expect(pageOrder(state, 0)).toEqual(['b'])
        expect(pageOrder(state, 1)).toEqual(['b'])
    })

    it('changing a skill id keeps its place on every page', () => {
        const state = big.reducer(twoPages('a', 'b'), big.actions.updateSkill({ index: 0, skill: createPassiveSkill({ inputId: 'p' }) }))
        expect(pageOrder(state, 0)).toEqual(['p', 'b'])
        expect(pageOrder(state, 1)).toEqual(['p', 'b'])
    })

    it(`stops adding pages at ${MAX_PAGES}`, () => {
        let state = big.getInitialState()
        for (let i = 0; i < MAX_PAGES + 2; i++) state = big.reducer(state, big.actions.addPage())
        expect(state.value.pages).toHaveLength(MAX_PAGES)
    })

    it('keeps the last page and opens a neighbour when the open page is deleted', () => {
        const state = twoPages('a')
        const [first, second] = state.value.pages
        const deleted = big.reducer(state, big.actions.deletePage(second.id))
        expect(deleted.value.pages.map(page => page.id)).toEqual([first.id])
        expect(deleted.pageId).toBe(first.id)
        expect(big.reducer(deleted, big.actions.deletePage(first.id)).value.pages).toHaveLength(1)
    })

    it('deleting another page keeps the open page open', () => {
        const state = twoPages('a')
        const [first, second] = state.value.pages
        expect(big.reducer(state, big.actions.deletePage(first.id)).pageId).toBe(second.id)
    })

    it.each([
        ['  Cover  ', 'Cover'],
        ['   ', 'Page 1'],
        ['x'.repeat(50), 'x'.repeat(40)],
    ])('renames a page from %j to %j', (name, expected) => {
        const state = big.getInitialState()
        const renamed = big.reducer(state, big.actions.renamePage({ pageId: state.value.pages[0].id, name }))
        expect(renamed.value.pages[0].name).toBe(expected)
    })

    it('moves pages and ignores unknown page ids when selecting', () => {
        const state = twoPages('a')
        const [first, second] = state.value.pages
        expect(big.reducer(state, big.actions.movePage({ fromId: second.id, toId: first.id })).value.pages.map(page => page.id)).toEqual([second.id, first.id])
        expect(big.reducer(state, big.actions.selectPage('missing')).pageId).toBe(second.id)
    })

    it('loading a card opens its first page', () => {
        const loaded = createIdInfo({ pages: [createPage([], { name: 'Loaded' })] })
        const state = big.reducer(twoPages('a'), big.actions.loadInfo(loaded))
        expect(state.pageId).toBeNull()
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
