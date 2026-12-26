import 'server-only'
import React from 'react'
import { ImageResponse } from 'next/og'
import { getSharedSave } from 'features/post/api/server/shares'
import { sharedPageImages } from 'features/post/sharePage/SharePage'
import { loadSiteIcon, loadSocialImage } from 'components/socialCard/loadSocialImage'
import { SOCIAL_CARD_COLORS, SOCIAL_CARD_SIZE, truncateText } from 'components/socialCard/socialCardUtils'
import { SocialCardChips, SocialCardFrame, SocialCardImage } from 'components/socialCard/SocialCard'
import { isUnavailable } from 'api/server/serverFetch'
import { getUnavailableContent } from 'components/unavailablePage/unavailableContent'
import formatDisplayDate from 'utils/formatDisplayDate'

export const shareSocialImageAlt = 'Card preview from Limbus ID Creator'

export async function renderShareSocialImage(shareKey: string): Promise<ImageResponse> {
    const [shared, siteIcon] = await Promise.all([getSharedSave(shareKey), loadSiteIcon()])
    if (!shared || isUnavailable(shared)) {
        const text = shared ? getUnavailableContent(shared.code).title : 'Card not found'
        return new ImageResponse(<SocialCardFrame siteIcon={siteIcon}><div style={{ display: 'flex', fontSize: 64 }}>{text}</div></SocialCardFrame>, SOCIAL_CARD_SIZE)
    }
    const [image, avatar] = await Promise.all([loadSocialImage(sharedPageImages(shared)[0]), loadSocialImage(shared.userIcon)])
    return new ImageResponse(<SocialCardFrame siteIcon={siteIcon}>
        {image && <SocialCardImage src={image} width={480} height={480}/>}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 24, justifyContent: 'center' }}>
            <div style={{ display: 'flex', fontSize: image ? 56 : 72, fontWeight: 700, lineHeight: 1.15 }}>{truncateText(shared.name, image ? 80 : 110)}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                {avatar && <SocialCardImage src={avatar} width={64} height={64} round/>}
                <span>by {truncateText(shared.userName, 40)}</span>
            </div>
            <SocialCardChips items={[shared.type]}/>
            <div style={{ display: 'flex', color: SOCIAL_CARD_COLORS.muted, fontSize: 26 }}>{`Saved ${formatDisplayDate(shared.saveTime)}`}</div>
        </div>
    </SocialCardFrame>, SOCIAL_CARD_SIZE)
}
