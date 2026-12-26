import { EMPTY_PICK, hasSlide, PickedSave, SlidePick, initialSaveFrom, moveSlide, pickSave, savePagesOf, toCreateRequest, toggleSlide, unpickSave } from './newPost'

const limits = { maxImages: 2, maxSlides: 4 }
const saved = (saveId: string, pageCount: number, missingPreview: number[] = []): PickedSave => ({
    key: saveId, saveId, type: 'Identity', name: saveId,
    pages: Array.from({ length: pageCount }, (_, i) => ({ id: `${saveId}${i}`, name: `Page ${i + 1}`, previewUrl: missingPreview.includes(i) ? '' : `https://cdn.test/${saveId}${i}.png` })),
})
const picked = (pick: SlidePick, save: PickedSave): SlidePick => {
    const result = pickSave(pick, save, limits)
    if ('error' in result) throw new Error(result.error)
    return result.pick
}
const pickedAll = (pick: SlidePick, save: PickedSave): SlidePick =>
    save.pages.reduce((current, page) => (hasSlide(current, save.key, page.id) ? current : toggleSlide(current, save.key, page.id, limits.maxSlides)), picked(pick, save))
const order = (pick: SlidePick) => pick.slides.map(slide => slide.pageId)

describe('pickSave', () => {
    it('adds only the first page with a preview', () => {
        expect(order(picked(EMPTY_PICK, saved('a', 3, [0])))).toEqual(['a1'])
    })

    it('adds only the asked page when it has a preview', () => {
        const result = pickSave(EMPTY_PICK, saved('a', 3), limits, 'a2')
        expect('pick' in result && order(result.pick)).toEqual(['a2'])
        const fallback = pickSave(EMPTY_PICK, saved('b', 3, [2]), limits, 'b2')
        expect('pick' in fallback && order(fallback.pick)).toEqual(['b0'])
    })

    it('refuses a save already in the post, past the save limit, without previews or with no slides left', () => {
        const one = pickedAll(EMPTY_PICK, saved('a', 4))
        expect(pickSave(one, saved('a', 1), limits)).toEqual({ error: expect.stringMatching(/already/) })
        expect(pickSave(one, saved('b', 1), limits)).toEqual({ error: expect.stringMatching(/at most 4 slides/) })
        expect(pickSave(EMPTY_PICK, saved('c', 2, [0, 1]), limits)).toEqual({ error: expect.stringMatching(/no page previews/) })
        const two = picked(picked(EMPTY_PICK, saved('a', 1)), saved('b', 1))
        expect(pickSave(two, saved('c', 1), limits)).toEqual({ error: expect.stringMatching(/at most 2 saves/) })
    })
})

describe('toggleSlide', () => {
    it('hides a page and shows it again at the end', () => {
        const pick = pickedAll(EMPTY_PICK, saved('a', 3))
        const hidden = toggleSlide(pick, 'a', 'a0', 4)
        expect(order(hidden)).toEqual(['a1', 'a2'])
        expect(order(toggleSlide(hidden, 'a', 'a0', 4))).toEqual(['a1', 'a2', 'a0'])
    })

    it('keeps the last page of a save', () => {
        const pick = picked(EMPTY_PICK, saved('a', 1))
        expect(toggleSlide(pick, 'a', 'a0', 4)).toBe(pick)
    })

    it('does not show a page past the slide limit or without a preview', () => {
        const full = toggleSlide(pickedAll(EMPTY_PICK, saved('a', 5)), 'a', 'a4', 4)
        expect(order(full)).toEqual(['a0', 'a1', 'a2', 'a3'])
        const noPreview = picked(EMPTY_PICK, saved('b', 2, [1]))
        expect(toggleSlide(noPreview, 'b', 'b1', 4)).toBe(noPreview)
    })
})

describe('moveSlide', () => {
    it('moves a slide to another place and ignores moves out of range', () => {
        const pick = picked(pickedAll(EMPTY_PICK, saved('a', 2)), saved('b', 1))
        expect(order(moveSlide(pick, 2, 0))).toEqual(['b0', 'a0', 'a1'])
        expect(order(moveSlide(pick, 0, 2))).toEqual(['a1', 'b0', 'a0'])
        expect(moveSlide(pick, 0, 3)).toBe(pick)
        expect(moveSlide(pick, -1, 0)).toBe(pick)
    })
})

describe('unpickSave', () => {
    it('removes the save and its slides only', () => {
        const pick = picked(pickedAll(EMPTY_PICK, saved('a', 2)), saved('b', 1))
        const left = unpickSave(pick, 'a')
        expect(left.saves.map(save => save.saveId)).toEqual(['b'])
        expect(order(left)).toEqual(['b0'])
    })
})

describe('toCreateRequest', () => {
    it('sends the saves and the slides in their order', () => {
        const pick = moveSlide(picked(picked(EMPTY_PICK, saved('a', 1)), saved('b', 1)), 1, 0)
        expect(toCreateRequest(pick)).toEqual({
            cards: [{ saveId: 'a', type: 'Identity' }, { saveId: 'b', type: 'Identity' }],
            slides: [{ saveId: 'b', pageId: 'b0' }, { saveId: 'a', pageId: 'a0' }],
        })
    })
})

describe('savePagesOf', () => {
    it('reads each page preview, empty when the page has none', () => {
        expect(savePagesOf({ pages: [{ id: 'p', name: 'Cover', previewImg: 'u' }, { id: 'q', name: 'Kit' }] }))
            .toEqual([{ id: 'p', name: 'Cover', previewUrl: 'u' }, { id: 'q', name: 'Kit', previewUrl: '' }])
        expect(savePagesOf(undefined)).toEqual([])
    })
})

describe('initialSaveFrom', () => {
    const id = '3f2504e0-4f89-11d3-9a0c-0305e82c3301'

    it('reads a save id and type from the url', () => {
        expect(initialSaveFrom({ save: id, type: 'Ego' })).toEqual({ saveId: id, type: 'Ego' })
    })

    it('reads the open page when it is a valid id', () => {
        const page = '9a2504e0-4f89-11d3-9a0c-0305e82c3301'
        expect(initialSaveFrom({ save: id, type: 'Ego', page })).toEqual({ saveId: id, type: 'Ego', pageId: page })
        expect(initialSaveFrom({ save: id, type: 'Ego', page: 'bad' })).toEqual({ saveId: id, type: 'Ego' })
    })

    it('ignores a missing, repeated or bad value', () => {
        expect(initialSaveFrom({ save: id })).toBeNull()
        expect(initialSaveFrom({ save: 'nope', type: 'Ego' })).toBeNull()
        expect(initialSaveFrom({ save: id, type: 'Card' })).toBeNull()
        expect(initialSaveFrom({ save: [id, id], type: 'Ego' })).toBeNull()
    })
})
