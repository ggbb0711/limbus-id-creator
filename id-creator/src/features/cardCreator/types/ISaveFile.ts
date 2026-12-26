export interface ILinkedPost {
    id: string
    title: string
    code: string
    slug: string
}

export interface ISaveFile<T> {
    id: string
    name: string
    saveTime: string
    updateTime: string
    saveInfo: T
    previewImg?: string
    linkedPosts?: ILinkedPost[]
    shareCode?: string | null
    shareSlug?: string | null
}

export interface ISaveList<T> {
    list: ISaveFile<T>[]
    total: number
}
