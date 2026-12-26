import { renderShareSocialImage, shareSocialImageAlt } from "features/post/api/server/ShareSocialImage";
import { SOCIAL_CARD_CONTENT_TYPE, SOCIAL_CARD_SIZE } from "components/socialCard/socialCardUtils";

export const alt = shareSocialImageAlt
export const size = SOCIAL_CARD_SIZE
export const contentType = SOCIAL_CARD_CONTENT_TYPE

export default async function Image({ params }: { params: Promise<{ shareKey: string }> }) {
    const { shareKey } = await params
    return renderShareSocialImage(shareKey)
}
