export interface ReorderResult<T> {
    list: T[]
    newIndex: number
}

export function reorderSkills<T extends { inputId: string }>(list: readonly T[], fromId: string, toId: string): ReorderResult<T> | null {
    return reorderBy(list, item => item.inputId, fromId, toId)
}

export function reorderBy<T>(list: readonly T[], keyOf: (item: T) => string, fromId: string, toId: string): ReorderResult<T> | null {
    if (fromId === toId) return null
    const from = list.findIndex(item => keyOf(item) === fromId)
    if (from < 0 || !list.some(item => keyOf(item) === toId)) return null
    const next = list.slice()
    const [moved] = next.splice(from, 1)
    const target = next.findIndex(item => keyOf(item) === toId)
    const newIndex = from <= target ? target + 1 : target
    next.splice(newIndex, 0, moved)
    return { list: next, newIndex }
}
