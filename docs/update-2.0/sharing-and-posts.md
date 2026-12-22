# 2.0 sharing and posts

Design for posts and share links with pages. Agreed with the owner on 2026-12-22. Nothing here is built yet; `UPDATE.md` tracks progress.

Related: [data-model.md](data-model.md), [editor.md](editor.md).

## Structure

```
Post             title, description, tags, visibility, code, slug
└─ PostCard      one per save in the post: save link, type, snapshot
   └─ PostSlide  one per page shown: page id, position, preview image
```

- A post holds up to 8 saves (`PostCard`) and up to 16 slides in total (`PostSlide`).
- Each slide is one page of one save. Slides of different saves can be mixed in any order.
- `PostSlide` replaces `PostImage`. Each slide names its card, so `PostProfile.MergeCardInfoAndImages` (which pairs images with cards by preview id) goes away.
- Keep extending `Post`. The old item "archive the old post table" is dropped, because posts already link to saves through `PostCard`.

## Snapshot

A `PostCard` stores a frozen copy of its save in `Snapshot` (jsonb, replaces `SaveInfo`):

- The card itself: title, name, color, splash art, icon, stats.
- The chosen pages with their settings, and per page its skill positions and shortened status.
- Only the skills visible on at least one chosen page. A skill hidden on every chosen page never reaches the post.
- Every custom effect that the included skill text refers to (`ce:<inputId>`, including custom coin effects), even when it is hidden on every chosen page or is only on other pages. These are used only for the status effect popup and are not drawn as skills. The editor scans all pages of the save to find them.
- Built-in status effects are not stored; the frontend has them.

Each slide keeps its own link to the preview image, so the image cleanup job keeps it even after the save uploads a newer preview.

## Keeping a post up to date

Posts and share links only change when the owner asks:

- Saving the card does not change any post. The snapshot stays until the owner presses "Update post" in the editor or on the edit page.
- "Update post" writes a new snapshot of the save into that post.
- A post that updates on every save (a "live" mode) is left out for now. If it is added later, it writes the same snapshot, so the post page does not change.

- A page added to the save later is not added to the post by "Update post". The editor shows "1 new page not in this post" with a button to add it.
- A page deleted from the save drops its slide at the next update.
- If the save is deleted, the post keeps its last snapshot, as today (`PostService.UnlinkSave`).

## URLs

```
/post/lcd-osir-team-ishmael-k3x9p2wq0z     public post
/share/lcd-osir-team-ishmael-k3x9p2wq0z    share link (unlisted)
      └──────── slug ─────────┘ └ code ┘
```

- The code finds the post. The slug is only for people and search engines.
- A missing or wrong slug redirects to the correct URL, so a typo or an old link never breaks.
- The code: 10 random letters and digits, too many to guess, so unlisted posts stay private. Stored on `Post` with a unique index, never reused.
- The slug: made from the title, lowercase ASCII, words joined by `-`, cut at a word boundary to at most 60 characters. Titles cannot be changed after posting, so it does not change. A title with no Latin letters gives only the code (`/post/k3x9p2wq0z`).
- Old links `/post/<guid>` redirect permanently to the new URL, so links already on Reddit, Discord and in search results keep working.
- The edit page moves to `/post/<slug>-<code>/edit`.
- There is no separate `/s/<code>` short link; the post URL is already short.

Code to change: links go through `postPath()` and `absolutePostUrl()` in `features/post/utils/postUrl.ts`, which then take the post instead of its id. Three places build `/post/<id>` themselves and must use it: `components/settingMenu/LinkedPosts.tsx`, `api/server/revalidatePost.ts`, and the redirect after posting in `newPostPage/NewPostPage.tsx`. The sitemap and canonical URL follow `postPath()`.

## Share links

A share link is an unlisted post on its own path, `/share/<slug>-<code>`.

- It uses the post page design (`features/post/postPage/`): card images, card summary, share menu, and the preview image when the link is pasted on Discord or Reddit.
- It leaves out the list of recent IDs (`components/postSidebar/`) and the comments, but keeps the two Monumetric ads in the sidebar column (`PostPage.tsx`).
- It is not in the forum, forum search, the sitemap, or the owner's profile for other people. Search engines are told not to index it.
- `/post/...` with the code of an unlisted post gives not found, so the two paths never show the same page.
- One share link per save. It shows every page of the save in order; the owner can change which pages appear. Its title is the save name.
- "Update link" in the Share menu pushes the current save, like "Update post".
- "Publish to forum" makes it public. It then lives at `/post/...`, and the old `/share/...` link redirects there.
- Removed and banned rules are the same as for posts, so reports and moderation cover share links too.

## Share button in the editor

- "Copy link": saves the card to the cloud, creates the share link if there is none, and copies it.
- "Update link": shown when a share link exists; pushes the current save into it.
- "Post to forum": saves the card to the cloud, then opens the New Post page with this save already chosen.

All three need a logged-in user. A user who is not logged in gets the login menu.

## New post page

- Pick saves, and for each save the pages to show (all by default).
- Slides can be reordered by drag and drop, with move buttons for keyboard users.
- Counters show saves (8 at most) and slides (16 at most).

## Data

```csharp
enum PostVisibility  { Public, Unlisted }

static class PostRules
{
    const int MaxSaves = 8;
    const int MaxSlides = 16;
    const int CodeLength = 10;
    const int MaxSlugLength = 60;
}

[Index(Code, IsUnique = true)]
class Post                       // existing columns stay
{
    PostVisibility Visibility;
    string Code;
    string Slug;
}

[Index(SaveId)]                  // already there
class PostCard
{
    Guid Id;
    Guid PostId;                 // FK Post, cascade delete
    SaveType Type;               // was Kind
    Guid? SaveId;                // null when the save was deleted
    string Snapshot;             // jsonb, replaces SaveInfo
}

[Index(PostId, Position)] [Index(ImageId)]
class PostSlide                  // replaces PostImage
{
    Guid Id;
    Guid PostId;                 // FK Post, cascade delete
    Guid PostCardId;             // FK PostCard, cascade delete
    Guid PageId;                 // page id inside the snapshot
    int Position;
    Guid ImageId;                // FK ImageObj, the page preview
}
```

- Every query that lists posts filters on `Visibility`.
- Existing posts get `Visibility = Public`, a new code and a slug from their title. Each existing card becomes one slide of its one page, matching today's images.

## Bugs found

- "Most viewed" sorts by the total number of posts, not by views, so it does not sort at all: `id-creator-server/Server/Features/Post/Service/PostService.cs:38`.

## Prototypes

As `docs/prototype-feature.md` asks, start with at least two prototypes as artifacts: the Share menu in the editor, and the New Post page with pages and slides.

## Tests

Follow `docs/testing.md`.

- Snapshot: has only skills visible on the chosen pages; has custom effects referenced by included text even when hidden or on other pages; leaves out other custom effects.
- Slide and save limits at and over 16 and 8.
- Saving a card does not change its posts; "Update post" does.
- A page added to the save is not added to the post; a deleted page drops its slide on update.
- Slug: Latin title, title with symbols, non-Latin title (code only), long title cut at a word boundary.
- `/post/<wrong-slug>-<code>` and `/post/<code>` redirect to the correct URL; `/post/<guid>` redirects permanently; an unknown code gives not found; a removed post gives gone.
- `/share/...` opens an unlisted post without the recent IDs list and comments, with the sidebar ads; `/post/...` with an unlisted code gives not found; a published share link redirects to `/post/...`.
- An unlisted post is missing from the forum list, search, sitemap and other users' view of the owner's profile.
- Sharing the same save twice gives the same link.
- "Post to forum" opens the New Post page with the save chosen.
- Reordering slides keeps the order after saving the post.
- The image cleanup job keeps preview images used by slides.
- "Most viewed" sorts by views (write the test before the fix).
