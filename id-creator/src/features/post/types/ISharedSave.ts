import { PostCardType } from "./IPost"

export interface ISharedSave {
    code: string
    slug: string
    type: PostCardType
    name: string
    saveTime: string
    saveInfo: unknown
    userId: string
    userName: string
    userIcon: string
}
