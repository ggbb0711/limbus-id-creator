import { PostSaveType, SlidePick, buildUploadTags, moveSlide, newPickedSave, pickFromPost, pickSave, refreshSave, toUpdateRequest, toggleSlide, undoRefresh, userTagsFromPost, validateNewPost } from './newPost'
import { IPost } from 'features/post/types/IPost'
import { TagList } from './TagList'

const limits = { maxTitleLength: 10, maxImages: 2, maxUserTags: 2 }
const save = (saveId: string, type: PostSaveType = 'Identity') => ({ saveId, type })

describe('validateNewPost', () => {
    it('rejects a whitespace-only or too long title', () => {
        expect(validateNewPost({ title: '   ', saves: [save('a')] }, limits)).toMatch(/Post name length/)
        expect(validateNewPost({ title: 'x'.repeat(11), saves: [save('a')] }, limits)).toMatch(/Post name length/)
    })

    it('needs between 1 and maxImages saves', () => {
        expect(validateNewPost({ title: 'ok', saves: [] }, limits)).toMatch(/between 1 and 2 images/)
        expect(validateNewPost({ title: 'ok', saves: [save('a'), save('b'), save('c')] }, limits)).toMatch(/images/)
    })

    it('accepts the exact limits', () => {
        expect(validateNewPost({ title: 'x'.repeat(10), saves: [save('a'), save('b')] }, limits)).toBeNull()
    })

    it('reports the title before the images', () => {
        expect(validateNewPost({ title: '', saves: [] }, limits)).toMatch(/Post name length/)
    })

    it('measures the trimmed title', () => {
        expect(validateNewPost({ title: '  ' + 'x'.repeat(10) + '  ', saves: [save('a')] }, limits)).toBeNull()
    })

    it('accepts a valid post', () => {
        expect(validateNewPost({ title: ' ok ', saves: [save('a')] }, limits)).toBeNull()
    })
})

describe('buildUploadTags', () => {
    it('adds each auto tag once', () => {
        expect(buildUploadTags([], [save('a'), save('b'), save('c', 'Ego')], 2)).toEqual({ tags: ['Identity', 'Ego'] })
    })

    it('does not duplicate a tag the user already picked', () => {
        expect(buildUploadTags([TagList.Identity, TagList.Faust], [save('a')], 2)).toEqual({ tags: ['Identity', 'Faust'] })
    })

    it('errors past the limit including the auto tag', () => {
        const result = buildUploadTags([TagList.Faust, TagList.Burn], [save('a'), save('b', 'Ego')], 2)
        expect(result).toEqual({ error: 'Post cannot have more than 3 tags (including the Identity/Ego tag)' })
    })
})

const post = {
    slides: [
        { pageId: 'p1', imageUrl: 'one.png', card: { id: 'c1', type: 'Identity', saveId: 's1', snapshot: { title: 'LCB', name: 'Faust', pages: [{ id: 'p1', name: 'Cover' }] } } },
        { pageId: null, imageUrl: 'plain.png', card: null },
        { pageId: null, imageUrl: 'old.png', card: { id: 'c2', type: 'Ego', saveId: null, snapshot: {} } },
        { pageId: 'p2', imageUrl: 'two.png', card: { id: 'c1', type: 'Identity', saveId: 's1', snapshot: { name: 'Faust', pages: [] } } },
    ],
} as unknown as IPost
const slideLimits = { maxImages: 4, maxSlides: 6 }
const latest = { name: 'Faust v2', pages: [{ id: 'p2', name: 'Kit', previewUrl: 'new2.png' }, { id: 'p3', name: 'Extra', previewUrl: 'new3.png' }] }
const refreshed = (pick: SlidePick, key: string) => {
    const result = refreshSave(pick, key, latest, slideLimits.maxSlides)
    if ('error' in result) throw new Error(result.error)
    return result.pick
}

describe('pickFromPost', () => {
    it('groups slides by card in slide order, names pages from the snapshot and skips slides without a card', () => {
        const pick = pickFromPost(post)
        expect(pick.saves.map(s => [s.key, s.saveId, s.name, s.pages.map(page => page.name)])).toEqual([
            ['c1', 's1', 'LCB Faust', ['Cover', 'Page 2']],
            ['c2', null, 'Ego', ['Page 1']],
        ])
        expect(pick.slides).toEqual([{ key: 'c1', pageId: 'p1' }, { key: 'c2', pageId: '' }, { key: 'c1', pageId: 'p2' }])
        expect(pickFromPost({} as IPost)).toEqual({ saves: [], slides: [] })
    })

    it('treats a picked save that is already a card in the post as a duplicate', () => {
        expect(pickSave(pickFromPost(post), newPickedSave('s1', 'Identity', 'Faust', latest.pages), slideLimits)).toEqual({ error: expect.stringMatching(/already/) })
    })
})

describe('refreshSave and undoRefresh', () => {
    it('swaps in the latest pages, keeps the slides whose page still exists, and undo brings the old pages back', () => {
        const pick = refreshed(pickFromPost(post), 'c1')
        expect(pick.saves[0].pages.map(page => page.id)).toEqual(['p2', 'p3'])
        expect(pick.slides).toEqual([{ key: 'c2', pageId: '' }, { key: 'c1', pageId: 'p2' }])
        expect(undoRefresh(pick, 'c1', slideLimits.maxSlides).saves[0].pages.map(page => page.id)).toEqual(['p1', 'p2'])
    })

    it('shows the first new page when none of the old pages are left, and refuses a save without previews', () => {
        const only = toggleSlide(pickFromPost(post), 'c1', 'p2', slideLimits.maxSlides)
        const pick = refreshSave(only, 'c1', { name: 'x', pages: [{ id: 'p9', name: 'New', previewUrl: 'u' }] }, slideLimits.maxSlides)
        expect('pick' in pick && pick.pick.slides.filter(slide => slide.key === 'c1')).toEqual([{ key: 'c1', pageId: 'p9' }])
        expect(refreshSave(pickFromPost(post), 'c1', { name: 'x', pages: [{ id: 'p9', name: 'New', previewUrl: '' }] }, 6)).toEqual({ error: expect.stringMatching(/no page previews/) })
    })

    it('does nothing for a card whose save was deleted', () => {
        const pick = pickFromPost(post)
        expect(refreshSave(pick, 'c2', latest, slideLimits.maxSlides)).toEqual({ pick })
    })
})

describe('toUpdateRequest', () => {
    it('keeps untouched cards by id, sends refreshed and new saves by save id, and lists slides in order', () => {
        const withNew = pickSave(refreshed(pickFromPost(post), 'c1'), newPickedSave('s9', 'Ego', 'New', [{ id: 'q1', name: 'A', previewUrl: 'q.png' }]), slideLimits)
        if ('error' in withNew) throw new Error(withNew.error)
        const pick = moveSlide(withNew.pick, 2, 0)
        expect(toUpdateRequest(pick)).toEqual({
            cards: [{ saveId: 's1', type: 'Identity' }, { cardId: 'c2' }, { saveId: 's9', type: 'Ego' }],
            slides: [{ saveId: 's9', pageId: 'q1' }, { cardId: 'c2', pageId: null }, { saveId: 's1', pageId: 'p2' }],
        })
    })
})

describe('userTagsFromPost', () => {
    it('drops the automatic Identity/Ego tags and unknown tags', () => {
        expect(userTagsFromPost(['Identity', 'Burn', 'Ego', 'Unknown'])).toEqual([TagList.Burn])
    })
})
