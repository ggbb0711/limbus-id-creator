namespace Server.Shared.Exception
{
    public sealed record ErrorInfo(string Code, string Message);

    public static class ApiErrors
    {
        private const string ContactAdmin = "If you think this is a mistake, please contact the site admin on Discord.";

        public static readonly ErrorInfo InvalidAccessToken = new("INVALID_ACCESS_TOKEN", "Invalid access token");
        public static readonly ErrorInfo InvalidRefreshToken = new("INVALID_REFRESH_TOKEN", "Missing or invalid refresh token");
        public static readonly ErrorInfo SessionExpired = new("SESSION_EXPIRED", "Session expired or revoked");
        public static readonly ErrorInfo AccountInactive = new("ACCOUNT_INACTIVE", "Account no longer exists or is inactive");
        public static readonly ErrorInfo GoogleTokenFailed = new("GOOGLE_TOKEN_FAILED", "Cannot get token from google.");

        public static readonly ErrorInfo UserNotFound = new("USER_NOT_FOUND", "User does not exist");
        public static readonly ErrorInfo NotSameUser = new("NOT_SAME_USER", "You are not logged in as this user");
        public static readonly ErrorInfo UserBanned = new("USER_BANNED", $"This account has been banned. {ContactAdmin}");

        public static readonly ErrorInfo PostNotFound = new("POST_NOT_FOUND", "Post does not exist");
        public static readonly ErrorInfo PostRemoved = new("POST_REMOVED", $"This post has been removed. {ContactAdmin}");
        public static readonly ErrorInfo PostCardNotFound = new("POST_CARD_NOT_FOUND", "This ID/EGO is no longer part of the post. Reload the page and try again.");
        public static readonly ErrorInfo PostTooManySlides = new("POST_TOO_MANY_SLIDES", $"A post can show at most {Server.Features.Post.PostRules.MaxSlides} pages. Pick fewer pages and try again.");
        public static readonly ErrorInfo PostPageNotFound = new("POST_PAGE_NOT_FOUND", "A page you picked is no longer in the save. Reload the page and try again.");
        public static readonly ErrorInfo PostAuthorBanned = new("POST_AUTHOR_BANNED", $"The author of this post has been banned. {ContactAdmin}");

        public static readonly ErrorInfo ShareNotFound = new("SHARE_NOT_FOUND", "This share link does not exist or was turned off");
        public static readonly ErrorInfo ShareRemoved = new("SHARE_REMOVED", $"This share link has been removed by the site admin. {ContactAdmin}");
        public static readonly ErrorInfo ShareAuthorBanned = new("SHARE_AUTHOR_BANNED", $"The author of this card has been banned. {ContactAdmin}");

        public static readonly ErrorInfo SaveNotFound = new("SAVE_NOT_FOUND", "Save does not exist");
        public static readonly ErrorInfo SaveUpdateFailed = new("SAVE_UPDATE_FAILED", "Cannot update save");
        public static readonly ErrorInfo SaveConflict = new("SAVE_CONFLICT", "This save was changed somewhere else since you opened it.");
        public static readonly ErrorInfo SaveLimitReached = new("SAVE_LIMIT_REACHED", $"You can keep at most {Server.Features.SaveInfo.SaveRules.MaxSavesPerUser} cloud saves. Delete a save to make a new one.");
        public static readonly ErrorInfo SavePreviewMissing = new("SAVE_PREVIEW_MISSING", "This save has no preview image. Save the card again, then post it.");
        public static readonly ErrorInfo SaveImagesPending = new("SAVE_IMAGES_PENDING", "Your save is still uploading, try again in a few seconds.");
        public static readonly ErrorInfo ImageNotUploaded = new("IMAGE_NOT_UPLOADED", "An image in this save was not uploaded through the site. Pick the image again and retry.");
        public static readonly ErrorInfo TooManyPendingUploads = new("TOO_MANY_PENDING_UPLOADS", "Too many images are waiting to be saved. Finish or retry your save first.");
        public static readonly ErrorInfo ResourceNotOwned = new("RESOURCE_NOT_OWNED", "You do not own this resource.");

        public static readonly ErrorInfo ValidationFailed = new("VALIDATION_FAILED", "Validation failed");
        public static readonly ErrorInfo InternalError = new("INTERNAL_ERROR", "Something went wrong with the server");
    }
}
