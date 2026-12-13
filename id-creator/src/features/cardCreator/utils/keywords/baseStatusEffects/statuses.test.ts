import { StatusEffectInfo } from 'features/cardCreator/types/StatusEffectInfo'
import { baseStatusEffectId, isStatusEffectId } from 'features/cardCreator/utils/keywords/statusEffectIds'
import triggers from './triggers.json'
import buff from './statuses/buff.json'
import debuff from './statuses/debuff.json'
import neutral from './statuses/neutral.json'

const files: Record<string, Record<string, StatusEffectInfo>> = { triggers, buff, debuff, neutral }

it('defines each status effect key in only one file', () => {
    const owners: Record<string, string[]> = {}
    for (const [file, entries] of Object.entries(files)) {
        for (const key of Object.keys(entries)) (owners[key] ??= []).push(file)
    }
    const duplicates = Object.entries(owners).filter(([, files]) => files.length > 1)
    expect(duplicates).toEqual([])
})

it('gives every status effect a key that is a valid id', () => {
    const invalid = Object.values(files).flatMap(Object.keys).filter(key => !isStatusEffectId(baseStatusEffectId(key)))
    expect(invalid).toEqual([])
})
