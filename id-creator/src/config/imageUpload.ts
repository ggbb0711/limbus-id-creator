export enum ImagePurpose {
    Thumbnail = "Thumbnail",
    SplashArt = "SplashArt",
    SinnerIcon = "SinnerIcon",
    SkillImage = "SkillImage",
    CustomEffectImage = "CustomEffectImage",
    UserIcon = "UserIcon",
}

export const STATIC_IMAGE_PREFIX = "/Images/"

const KB = 1024

export const MAX_STORED_IMAGE_BYTES: Readonly<Record<ImagePurpose, number>> = {
    [ImagePurpose.Thumbnail]: 512 * KB,
    [ImagePurpose.SplashArt]: 2048 * KB,
    [ImagePurpose.SinnerIcon]: 512 * KB,
    [ImagePurpose.SkillImage]: 512 * KB,
    [ImagePurpose.CustomEffectImage]: 512 * KB,
    [ImagePurpose.UserIcon]: 256 * KB,
}

export const maxStoredImageMB = (purpose: ImagePurpose): number => MAX_STORED_IMAGE_BYTES[purpose] / (KB * KB)
