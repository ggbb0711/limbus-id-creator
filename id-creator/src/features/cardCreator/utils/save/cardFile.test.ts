import { CARD_FILE_FORMAT } from 'features/cardCreator/constants'
import { CardType } from 'features/cardCreator/editors/CardEditorDefinition'
import { CardInfo } from 'features/cardCreator/types/CardInfo'
import { createEgoInfo } from 'features/cardCreator/types/IEgoInfo'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createPassiveSkill } from 'features/cardCreator/types/skills/passiveSkill/IPassiveSkill'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { CardFileError, cardFileName, parseCardFile, serializeCardFile } from './cardFile'

describe('serializeCardFile and parseCardFile', () => {
    it.each<[CardType, CardInfo]>([
        ['id', { ...createIdInfo(), name: 'Yi Sang', splashArt: 'data:image/webp;base64,AAAA' }],
        ['ego', { ...createEgoInfo(), name: 'Crow\'s Eye View' }],
    ])('reads back the %s card it wrote', (cardType, info) => {
        expect(parseCardFile(serializeCardFile(info, cardType), cardType)).toEqual({ ok: true, card: info })
    })

    it('leaves out the image file ids', () => {
        const info = { ...createIdInfo(), splashArt: 'https://bucket/img/a.webp', imageIds: { 'https://bucket/img/a.webp': 'file-1' } }
        const result = parseCardFile(serializeCardFile(info, 'id'), 'id')
        expect(result.ok && result.card).not.toHaveProperty('imageIds')
    })

    it.each([
        ['text that is not JSON', 'not json', CardFileError.InvalidJson],
        ['a file of another format', JSON.stringify({ format: 'other', cardType: 'id', card: {} }), CardFileError.NotACardFile],
        ['a file with no format', JSON.stringify({ cardType: 'id', card: {} }), CardFileError.NotACardFile],
        ['a file with no card', JSON.stringify({ format: CARD_FILE_FORMAT, cardType: 'id' }), CardFileError.NotACardFile],
        ['a card that is an array', JSON.stringify({ format: CARD_FILE_FORMAT, cardType: 'id', card: [] }), CardFileError.NotACardFile],
        ['an unknown card type', JSON.stringify({ format: CARD_FILE_FORMAT, cardType: 'boss', card: {} }), CardFileError.NotACardFile],
        ['a JSON array', '[]', CardFileError.NotACardFile],
        ['an EGO file', serializeCardFile(createEgoInfo(), 'ego'), CardFileError.WrongCardType],
    ])('rejects %s', (_, text, error) => {
        expect(parseCardFile(text, 'id')).toEqual({ ok: false, error })
    })
})

it('gives an imported card with a shared skill id unique ids once migrated', () => {
    const shared = createPassiveSkill()
    const text = serializeCardFile({ ...createIdInfo(), skillDetails: [shared, { ...shared, name: 'Copy' }] }, 'id')
    const result = parseCardFile(text, 'id')
    if (!result.ok) throw new Error(result.error)

    const ids = idEditor.migrate(result.card).skillDetails.map(skill => skill.inputId)

    expect(ids[0]).toBe(shared.inputId)
    expect(new Set(ids).size).toBe(2)
})

describe('cardFileName', () => {
    it.each([
        ['My card', 'id', 'My card.id.json'],
        ['a/b:c*?"<>|', 'ego', 'a_b_c______.ego.json'],
        ['   ', 'id', 'card.id.json'],
        [undefined, 'ego', 'card.ego.json'],
    ] as const)('names %p as %s', (name, cardType, expected) => {
        expect(cardFileName(name, cardType)).toBe(expected)
    })
})
