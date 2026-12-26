export const CONTACT_ADMIN_MESSAGE = "If you think this is a mistake, please contact the site admin on Discord:"

export const ERROR_MESSAGES = {
    INVALID_ACCESS_TOKEN: "Your session has expired. Please log in again.",
    INVALID_REFRESH_TOKEN: "Your session has expired. Please log in again.",
    SESSION_EXPIRED: "Your session has expired. Please log in again.",
    ACCOUNT_INACTIVE: "This account no longer exists or is inactive.",
    GOOGLE_TOKEN_FAILED: "Google sign-in failed. Please try again.",
    USER_NOT_FOUND: "This user does not exist.",
    NOT_SAME_USER: "You can only edit your own profile.",
    USER_BANNED: `This account has been banned. ${CONTACT_ADMIN_MESSAGE}`,
    POST_NOT_FOUND: "This post does not exist.",
    POST_REMOVED: `This post has been deleted by its author or removed by the site admin. ${CONTACT_ADMIN_MESSAGE}`,
    POST_CARD_NOT_FOUND: "This ID/EGO is no longer part of the post. Reload the page and try again.",
    POST_TOO_MANY_SLIDES: "A post can show at most 16 pages. Pick fewer pages and try again.",
    POST_PAGE_NOT_FOUND: "A page you picked is no longer in the save. Reload the page and try again.",
    POST_AUTHOR_BANNED: `The author of this post has been banned. ${CONTACT_ADMIN_MESSAGE}`,
    SHARE_NOT_FOUND: "This share link does not exist or was turned off.",
    SHARE_REMOVED: `This share link has been removed by the site admin. ${CONTACT_ADMIN_MESSAGE}`,
    SHARE_AUTHOR_BANNED: `The author of this card has been banned. ${CONTACT_ADMIN_MESSAGE}`,
    SAVE_NOT_FOUND: "This save does not exist.",
    SAVE_UPDATE_FAILED: "This save could not be updated.",
    SAVE_CONFLICT: "This save was changed somewhere else since you opened it.",
    SAVE_LIMIT_REACHED: "You can keep at most 50 cloud saves. Delete a save to make a new one.",
    SAVE_PREVIEW_MISSING: "This save has no preview image. Save the card again, then post it.",
    SAVE_IMAGES_PENDING: "Your save is still uploading, try again in a few seconds.",
    IMAGE_NOT_UPLOADED: "An image in this save was not uploaded through the site. Pick the image again and retry.",
    TOO_MANY_PENDING_UPLOADS: "Too many images are waiting to be saved. Finish or retry your save first.",
    RESOURCE_NOT_OWNED: "You can only change your own saves and posts.",
    VALIDATION_FAILED: null,
    INTERNAL_ERROR: "Something went wrong with the server",
} as const satisfies Record<string, string | null>

export type ErrorCode = keyof typeof ERROR_MESSAGES

export const isErrorCode = (code: unknown): code is ErrorCode =>
    typeof code === "string" && Object.hasOwn(ERROR_MESSAGES, code)

export const UNAVAILABLE_TITLES = {
    POST_REMOVED: "Post removed",
    POST_AUTHOR_BANNED: "Post unavailable",
    SHARE_REMOVED: "Share link removed",
    SHARE_AUTHOR_BANNED: "Card unavailable",
    USER_BANNED: "User banned",
} as const satisfies Partial<Record<ErrorCode, string>>

export const getErrorMessage = (code: unknown): string | null =>
    isErrorCode(code) ? ERROR_MESSAGES[code] : null
