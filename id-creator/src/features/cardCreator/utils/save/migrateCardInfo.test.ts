import { createEgoInfo } from 'features/cardCreator/types/IEgoInfo'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { CURRENT_SCHEMA_VERSION, fixAssetPath, migrateEgoInfo, migrateIdInfo, migrateSaveFile, migrateSkills } from './migrateCardInfo'
import { MAX_PAGES } from 'features/cardCreator/constants'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'

const firstPage = (raw: unknown) => migrateIdInfo(raw).pages[0]

describe('fixAssetPath', () => {
    it.each([
        ['Images/sinner-icon/Faust.png', '/Images/sinner-icon/Faust.webp'],
        ['/Images/sinner-icon/Faust.png', '/Images/sinner-icon/Faust.webp'],
        ['/Images/sinner-icon/Faust.webp', '/Images/sinner-icon/Faust.webp'],
        ['data:image/png;base64,abc.png', 'data:image/png;base64,abc.png'],
    ])('turns %s into %s', (input, expected) => {
        expect(fixAssetPath(input, 'fallback')).toBe(expected)
    })

    it.each([undefined, null, '', 3])('falls back for %p', input => {
        expect(fixAssetPath(input, 'fallback')).toBe('fallback')
    })
})

describe('migrateSkills', () => {
    it('drops unknown types and non-objects', () => {
        const skills = migrateSkills([{ type: 'Bogus' }, null, 'x', { type: 'PassiveSkill', name: 'Keep' }])
        expect(skills).toHaveLength(1)
        expect(skills[0]).toMatchObject({ type: 'PassiveSkill', name: 'Keep' })
    })

    it('removes the legacy index field', () => {
        const [skill] = migrateSkills([{ type: 'PassiveSkill', index: 4 }])
        expect(skill).not.toHaveProperty('index')
    })

    it('fills showDefenseIcon on old defense skills', () => {
        const [skill] = migrateSkills([{ type: 'DefenseSkill', name: 'Guard' }])
        expect(skill).toMatchObject({ type: 'DefenseSkill', name: 'Guard', showDefenseIcon: true })
    })

    it('fills skillFrame on old offense skills', () => {
        const [skill] = migrateSkills([{ type: 'OffenseSkill', skillFrame: '' }])
        expect(skill).toMatchObject({ skillFrame: '1' })
    })

    it('returns an empty list for non-arrays', () => {
        expect(migrateSkills(undefined)).toEqual([])
    })

    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const VALID_ID = '1b4e28ba-2fa1-41d2-883f-0016d3cca427'

    it.each([
        ['missing', undefined],
        ['a number', 7],
        ['not a UUID', 'effect-1'],
        ['empty', ''],
    ])('gives a new UUID when the inputId is %s', (_, inputId) => {
        const [skill] = migrateSkills([{ type: 'PassiveSkill', inputId }])
        expect(skill.inputId).toMatch(UUID)
    })

    it('keeps the first of two skills sharing an inputId and renews the second', () => {
        const [first, second] = migrateSkills([
            { type: 'CustomEffect', inputId: VALID_ID },
            { type: 'PassiveSkill', inputId: VALID_ID },
        ])
        expect(first.inputId).toBe(VALID_ID)
        expect(second.inputId).toMatch(UUID)
        expect(second.inputId).not.toBe(VALID_ID)
    })

    it('keeps valid unique inputIds', () => {
        const other = '6f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6'
        const skills = migrateSkills([{ type: 'CustomEffect', inputId: VALID_ID }, { type: 'PassiveSkill', inputId: other }])
        expect(skills.map(skill => skill.inputId)).toEqual([VALID_ID, other])
    })
})

describe('migrateIdInfo', () => {
    it('returns defaults for null input', () => {
        const info = migrateIdInfo(null)
        const { skillDetails, pages, ...rest } = createIdInfo()
        expect(info).toMatchObject({ ...rest, schemaVersion: CURRENT_SCHEMA_VERSION })
        expect(info.skillDetails).toHaveLength(skillDetails.length)
        expect(info.pages).toEqual([{ ...pages[0], id: expect.any(String), skills: info.skillDetails.map(skill => ({ skillId: skill.inputId, hidden: false, shortened: false })) }])
    })

    it('does not throw when sinnerIcon is missing', () => {
        expect(migrateIdInfo({ title: 'Old' }).sinnerIcon).toBe(createIdInfo().sinnerIcon)
    })

    it('fixes legacy png paths for icon and rarity', () => {
        const info = migrateIdInfo({ sinnerIcon: 'Images/sinner-icon/Faust.png', rarity: 'Images/rarity/3.png' })
        expect(info.sinnerIcon).toBe('/Images/sinner-icon/Faust.webp')
        expect(info.rarity).toBe('/Images/rarity/3.webp')
    })

    it('converts string traits to objects, keeps valid objects and handles undefined', () => {
        expect(migrateIdInfo({ traits: ['a', 3, null, { value: 'b', crossed: true }, { value: 5 }, { value: 'c' }] }).traits).toEqual([
            { value: 'a', crossed: false },
            { value: 'b', crossed: true },
            { value: 'c', crossed: false },
        ])
        expect(migrateIdInfo({ traits: undefined }).traits).toEqual([])
    })

    it('merges a partial splash art translation', () => {
        expect(firstPage({ splashArtTranslation: { x: 5 } }).splashArtTranslation).toEqual({ x: 5, y: 0 })
    })

    it('forces localSaveId to 1', () => {
        expect(migrateIdInfo({ localSaveId: 7 }).localSaveId).toBe(1)
    })

    it('keeps an existing empty skill list', () => {
        expect(migrateIdInfo({ skillDetails: [] }).skillDetails).toEqual([])
    })

    it('falls back for fields with the wrong type', () => {
        const info = migrateIdInfo({ title: 5, hp: '120', staggerResist: null, splashArtScale: Infinity, slashResistant: 2 })
        const defaults = createIdInfo()
        expect(info.title).toBe(defaults.title)
        expect(info.hp).toBe(defaults.hp)
        expect(info.staggerResist).toBe(defaults.staggerResist)
        expect(info.pages[0].splashArtScale).toBe(defaults.pages[0].splashArtScale)
        expect(info.slashResistant).toBe(2)
    })

    it('keeps valid fields', () => {
        const info = migrateIdInfo({ title: 'Title', name: 'Name', hp: 120, minSpeed: 2, maxSpeed: 5, staggerResist: '60%', sinnerColor: '#fff' })
        expect(info).toMatchObject({ title: 'Title', name: 'Name', hp: 120, minSpeed: 2, maxSpeed: 5, staggerResist: '60%', sinnerColor: '#fff' })
    })

    it('keeps image ids and drops entries that are not ids', () => {
        const info = migrateIdInfo({ imageIds: { 'https://s3/a.webp': 'id-a', 'https://s3/b.webp': 3, 'https://s3/c.webp': '' } })
        expect(info.imageIds).toEqual({ 'https://s3/a.webp': 'id-a' })
        expect(migrateIdInfo({ imageIds: 'junk' }).imageIds).toBeUndefined()
    })

    it('drops unknown fields', () => {
        expect(migrateIdInfo({ title: 'T', bogus: 1 })).not.toHaveProperty('bogus')
    })

    it.each([[[]], ['text'], [42], [undefined]])('returns defaults for non-object input %p', raw => {
        const info = migrateIdInfo(raw)
        expect(info.rarity).toBe(createIdInfo().rarity)
        expect(info.traits).toEqual([])
        expect(info.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    })

    it('uses the default translation for a non-object or bad coordinates', () => {
        expect(firstPage({ splashArtTranslation: [1, 2] }).splashArtTranslation).toEqual({ x: 0, y: 0 })
        expect(firstPage({ splashArtTranslation: { x: 'a', y: 3 } }).splashArtTranslation).toEqual({ x: 0, y: 3 })
    })

    it('uses the default skills when skillDetails is not an array', () => {
        expect(migrateIdInfo({ skillDetails: 'x' }).skillDetails).toHaveLength(createIdInfo().skillDetails.length)
    })

    it('overrides a stored schemaVersion', () => {
        expect(migrateIdInfo({ schemaVersion: 0 }).schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    })
})

describe('migrateEgoInfo', () => {
    it('merges partial sin records with defaults', () => {
        const info = migrateEgoInfo({ sinCost: { wrath: 3 }, sinResistant: { pride: 2, lust: 'x' } })
        expect(info.sinCost).toEqual({ ...createEgoInfo().sinCost, wrath: 3 })
        expect(info.sinResistant).toEqual({ ...createEgoInfo().sinResistant, pride: 2 })
    })

    it('uses default records when missing', () => {
        const info = migrateEgoInfo({})
        expect(info.sinCost).toEqual(createEgoInfo().sinCost)
        expect(info.sinResistant).toEqual(createEgoInfo().sinResistant)
    })

    it('uses default records when they are arrays', () => {
        expect(migrateEgoInfo({ sinCost: [1, 2] }).sinCost).toEqual(createEgoInfo().sinCost)
    })

    it('keeps a valid ego level and falls back for an unknown one', () => {
        expect(migrateEgoInfo({ egoLevel: 'HE' }).egoLevel).toBe('HE')
        expect(migrateEgoInfo({ egoLevel: 'GOD' }).egoLevel).toBe(createEgoInfo().egoLevel)
    })

    it('falls back for a non-numeric sanity cost', () => {
        expect(migrateEgoInfo({ sanityCost: '3' }).sanityCost).toBe(0)
        expect(migrateEgoInfo({ sanityCost: 3 }).sanityCost).toBe(3)
    })

    it('fixes legacy png paths for the sinner icon', () => {
        expect(migrateEgoInfo({ sinnerIcon: 'Images/sinner-icon/Faust.png' }).sinnerIcon).toBe('/Images/sinner-icon/Faust.webp')
    })
})

describe('migrateSaveFile', () => {
    it('maps legacy saveName to name', () => {
        const file = migrateSaveFile({ id: 'a', saveName: 'Old name', saveInfo: {} }, migrateIdInfo)
        expect(file.name).toBe('Old name')
        expect(file.id).toBe('a')
        expect(file.saveInfo.rarity).toBe(createIdInfo().rarity)
    })

    it('prefers name over saveName', () => {
        expect(migrateSaveFile({ name: 'New', saveName: 'Old' }, migrateIdInfo).name).toBe('New')
    })

    it('fills blanks for garbage input', () => {
        expect(migrateSaveFile(null, () => 'info')).toEqual({
            id: '', name: 'Untitled', saveTime: '', updateTime: '', previewImg: '', saveInfo: 'info',
        })
    })

    it('uses saveName when name has the wrong type', () => {
        expect(migrateSaveFile({ name: 5, saveName: 'Old' }, migrateIdInfo).name).toBe('Old')
    })

    it('blanks fields with the wrong type', () => {
        const file = migrateSaveFile({ id: 3, saveTime: {}, updateTime: null, previewImg: null, name: 'n' }, () => 'info')
        expect(file).toEqual({ id: '', name: 'n', saveTime: '', updateTime: '', previewImg: '', saveInfo: 'info' })
    })

    it('passes the raw saveInfo to the migrator', () => {
        const migrate = jest.fn(() => 'info')
        migrateSaveFile({ saveInfo: { title: 'x' } }, migrate)
        expect(migrate).toHaveBeenCalledWith({ title: 'x' })
    })

    it('handles array input', () => {
        expect(migrateSaveFile([], () => 'info').name).toBe('Untitled')
    })
})

describe('card styling migration', () => {
    it.each([migrateIdInfo, migrateEgoInfo])('gives old saves without styling fields the defaults (%p)', (migrate) => {
        expect(migrate({ title: 'Old card' }).pages).toEqual([expect.objectContaining({ layout: 'Horizontal', width: 1440, height: 1000 })])
    })

    it.each([migrateIdInfo, migrateEgoInfo])('keeps valid styling values (%p)', (migrate) => {
        expect(migrate({ cardLayout: 'Vertical', cardWidth: 1800, cardHeight: 1200 }).pages[0]).toMatchObject({ layout: 'Vertical', width: 1800, height: 1200 })
    })

    it.each(['Diagonal', 3, null])('falls back to Horizontal for the layout %p', (cardLayout) => {
        expect(firstPage({ cardLayout }).layout).toBe('Horizontal')
    })

    it.each([
        [100, 900],
        [9000, 3200],
        [1500, 1500],
    ])('clamps card width %p to %p', (cardWidth, expected) => {
        expect(migrateEgoInfo({ cardWidth }).pages[0].width).toBe(expected)
    })

    it.each([
        [100, 700],
        [9000, 3000],
        [1300, 1300],
    ])('clamps card height %p to %p', (cardHeight, expected) => {
        expect(firstPage({ cardHeight }).height).toBe(expected)
    })

    it('uses the defaults for sizes with the wrong type', () => {
        expect(firstPage({ cardWidth: 'wide', cardHeight: NaN })).toMatchObject({ width: 1440, height: 1000 })
    })
})

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

describe('page migration', () => {
    const skills = [A, B].map(inputId => createOffenseSkill({ inputId }))
    const page = (overrides: object) => ({ id: '0d6f8a52-1f0e-4b8b-9d0b-6f1d5c2a7e10', name: 'Cover', layout: 'Vertical', width: 1800, height: 1200,
        splashArtMode: 'Background', splashArtScale: 2, splashArtTranslation: { x: 4, y: 5 }, hideStats: true, hideSinCost: false, hideSinResistance: false, isPreview: true,
        skills: [{ skillId: B, hidden: false, shortened: true }, { skillId: A, hidden: true, shortened: false }], ...overrides })

    it('turns a v4 card into one page that keeps its layout, size and splash position with every skill visible', () => {
        const info = migrateIdInfo({ skillDetails: skills, cardLayout: 'Vertical', cardWidth: 1800, cardHeight: 1200, splashArtScale: 2, splashArtTranslation: { x: 4, y: 5 } })
        expect(info.pages).toEqual([expect.objectContaining({ layout: 'Vertical', width: 1800, height: 1200, splashArtScale: 2, splashArtTranslation: { x: 4, y: 5 }, splashArtMode: 'Beside' })])
        expect(info.pages[0].skills).toEqual([{ skillId: A, hidden: false, shortened: false }, { skillId: B, hidden: false, shortened: false }])
        expect(info).not.toHaveProperty('cardLayout')
    })

    it('treats a page saved before preview pages existed as a normal page', () => {
        const older: Record<string, unknown> = page({})
        delete older.isPreview
        expect(migrateIdInfo({ skillDetails: skills, pages: [older] }).pages[0].isPreview).toBe(false)
    })

    it('keeps saved pages as they are', () => {
        expect(migrateEgoInfo({ skillDetails: skills, pages: [page({})] }).pages).toEqual([page({})])
    })

    it('drops skills a page lists that the card does not have and adds missing ones as hidden', () => {
        const migrated = migrateIdInfo({ skillDetails: skills, pages: [page({ skills: [{ skillId: 'gone' }, { skillId: B }, { skillId: B, hidden: true }] })] })
        expect(migrated.pages[0].skills).toEqual([{ skillId: B, hidden: false, shortened: false }, { skillId: A, hidden: true, shortened: false }])
    })

    it('repairs bad page values', () => {
        const migrated = firstPage({ pages: [page({ id: 'not-a-uuid', name: '   ', layout: 'Diagonal', width: 99999, splashArtMode: 'Tiled', hideStats: 'yes', skills: 'x' })] })
        expect(migrated).toMatchObject({ name: 'Page 1', layout: 'Horizontal', width: 3200, splashArtMode: 'Beside', hideStats: false })
        expect(migrated.id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it(`keeps at most ${MAX_PAGES} pages and gives repeated page ids new ids`, () => {
        const pages = migrateIdInfo({ skillDetails: skills, pages: Array.from({ length: MAX_PAGES + 2 }, () => page({})) }).pages
        expect(pages).toHaveLength(MAX_PAGES)
        expect(new Set(pages.map(p => p.id)).size).toBe(MAX_PAGES)
    })

    it('builds one page when the saved page list is empty', () => {
        expect(migrateIdInfo({ skillDetails: skills, pages: [] }).pages).toHaveLength(1)
    })
})
