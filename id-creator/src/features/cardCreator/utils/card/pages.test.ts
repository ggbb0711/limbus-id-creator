import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createPage } from 'features/cardCreator/types/ICardPage'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { createDefenseSkill } from 'features/cardCreator/types/skills/defenseSkill/IDefenseSkill'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createMentalEffect } from 'features/cardCreator/types/skills/mentalEffect/IMentalEffect'
import { findPage, nextPageName, pagePreviewHash, pagesUsingSkill, syncPageSkills, viewPage } from './pages'

const card = () => createIdInfo({ skillDetails: ['a', 'b', 'c'].map(inputId => createOffenseSkill({ inputId })) })
const shown = (skillId: string) => ({ skillId, hidden: false, shortened: false })
const hidden = (skillId: string) => ({ skillId, hidden: true, shortened: false })

describe('viewPage', () => {
    it('shows the visible skills in page order with the page layout', () => {
        const info = card()
        const page = createPage([], { layout: 'Vertical', width: 2000, skills: [shown('c'), hidden('a'), shown('b')] })
        const view = viewPage(info, page)
        expect(view.pageSkills.map(skill => skill.inputId)).toEqual(['c', 'b'])
        expect(view).toMatchObject({ cardLayout: 'Vertical', cardWidth: 2000, page })
        expect(view.skillDetails).toHaveLength(3)
    })

    it('shows only active skills and passives on a preview page', () => {
        const info = createIdInfo({ skillDetails: [
            createOffenseSkill({ inputId: 'o' }), createPassiveSkill({ inputId: 'p' }),
            createCustomEffect({ inputId: 'c' }), createMentalEffect({ inputId: 'm' }), createDefenseSkill({ inputId: 'd' }),
        ] })
        const skills = ['o', 'p', 'c', 'm', 'd'].map(shown)
        expect(viewPage(info, createPage([], { skills })).pageSkills).toHaveLength(5)
        expect(viewPage(info, createPage([], { skills, isPreview: true })).pageSkills.map(skill => skill.inputId)).toEqual(['o', 'p', 'd'])
    })
})

describe('findPage', () => {
    it('falls back to the first page for an unknown or missing id', () => {
        const info = card()
        expect(findPage(info, 'missing')).toBe(info.pages[0])
        expect(findPage(info, null)).toBe(info.pages[0])
    })
})

describe('nextPageName', () => {
    it('numbers the next page and skips names in use', () => {
        expect(nextPageName([createPage([])])).toBe('Page 2')
        expect(nextPageName([createPage([], { name: 'Page 2' }), createPage([], { name: 'Page 3' })])).toBe('Page 4')
    })
})

describe('syncPageSkills', () => {
    it('drops unknown and repeated skills and adds missing ones hidden at the end', () => {
        expect(syncPageSkills([shown('z'), shown('b'), hidden('b')], ['a', 'b'])).toEqual([shown('b'), hidden('a')])
    })
})

describe('pagesUsingSkill', () => {
    it('names the pages that show the skill', () => {
        const pages = [createPage([], { name: 'One', skills: [shown('a')] }), createPage([], { name: 'Two', skills: [hidden('a')] })]
        expect(pagesUsingSkill(pages, 'a').map(page => page.name)).toEqual(['One'])
    })
})

describe('pagePreviewHash', () => {
    it('changes with the page and the card but not with other pages', () => {
        const info = card()
        const [first] = info.pages
        const other = createPage(['a'], { name: 'Other' })
        const withOther = { ...info, pages: [first, other] }
        const hash = pagePreviewHash(info, first)
        expect(pagePreviewHash(withOther, first)).toBe(hash)
        expect(pagePreviewHash(info, { ...first, height: 1200 })).not.toBe(hash)
        expect(pagePreviewHash({ ...info, title: 'Changed' }, first)).not.toBe(hash)
    })
})
