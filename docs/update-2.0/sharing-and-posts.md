# 2.0 sharing and posts

Design for posts and share links with pages. Agreed with the owner on 2026-12-22; share links changed the same day from unlisted posts to links that read the save directly. `UPDATE.md` tracks progress.

Related: [data-model.md](data-model.md), [editor.md](editor.md).

## Structure

```
Post             title, description, tags, code, slug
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

Posts only change when the owner asks (share links always show the last cloud save, see below):

- Saving the card does not change any post. The snapshot stays until the owner updates the post.
- "Update post", next to each linked post in the editor's cloud save menu, opens the post's edit page. There "Update from save" loads the latest version of a card's save, and "Save changes" writes the new snapshot through the normal edit request.
- A post that updates on every save (a "live" mode) is left out for now. If it is added later, it writes the same snapshot, so the post page does not change.

- A page added to the save later is not added to the post on update. The owner can turn it on with its page button on the edit page.
- A page deleted from the save drops its slide at the next update.
- If the save is deleted, the post keeps its last snapshot, as today (`PostService.UnlinkSave`).

## URLs

```
/post/lcd-osir-team-ishmael-k3x9p2wq0z     public post
/share/lcd-ishmael-k3x9p2wq0z              share link of a save
      └──────── slug ─────────┘ └ code ┘
```

- The code finds the post. The slug is only for people and search engines.
- A missing or wrong slug redirects to the correct URL, so a typo or an old link never breaks.
- The code: 10 random letters and digits, too many to guess, so share links stay private. Stored on `Post` (or on `Save` for a share link) with a unique index.
- The slug: made from the title, lowercase ASCII, words joined by `-`, cut at a word boundary to at most 60 characters. Titles cannot be changed after posting, so it does not change. A title with no Latin letters gives only the code (`/post/k3x9p2wq0z`).
- Old links `/post/<guid>` redirect permanently to the new URL, so links already on Reddit, Discord and in search results keep working.
- The edit page moves to `/post/<slug>-<code>/edit`.
- There is no separate `/s/<code>` short link; the post URL is already short.

Code to change: links go through `postPath()` and `absolutePostUrl()` in `features/post/utils/postUrl.ts`, which then take the post instead of its id. Three places build `/post/<id>` themselves and must use it: `components/settingMenu/LinkedPosts.tsx`, `api/server/revalidatePost.ts`, and the redirect after posting in `newPostPage/NewPostPage.tsx`. The sitemap and canonical URL follow `postPath()`.

## Share links

A share link belongs to a save, not to a post. It reads the save directly, so there is no snapshot and nothing to update: the link always shows the last cloud save. Unsaved changes in the editor do not show until the card is saved.

- The save holds `ShareCode` (null when the link is off). The slug comes from the save name at read time, so renaming the save changes the url and the old url redirects.
- `/share/<slug>-<code>` opens the card in the editor itself in read-only mode (`features/cardCreator/pages/CardViewer.tsx`, layout A): the editor's General & Stats inputs and Skills list (with search) on the left, the card in the middle, the selected skill's inputs on the right, page tabs to switch pages. Every input is locked. Inputs that only style the card are left out: sinner colour, splash art placement and upload, image uploads, skill frame, defence icon, custom effect colour, show/hide and shorten, skill actions, Page Config, adding traits, drag and drop, reset and saving. A bar above shows the save name, author and save date. It uses its own store, so viewing a link never changes the card being edited. No ads, no footer, no comments; a preview image for Discord or Reddit.
- It shows only skills that are visible on at least one page, plus custom effects their text uses, like a post snapshot. Image ids are not sent.
- It is not in the forum, forum search or the sitemap. Search engines are told not to index it.
- The owner can turn the link off (the url then gives not found) or make a new link (the old url stops working).
- Deleting the save makes the link give not found.
- Moderation: `Save.IsShareRemoved` makes the link give gone with `SHARE_REMOVED`; a banned author gives `SHARE_AUTHOR_BANNED`. There is no admin tool for it yet.

## Share button in the editor

- "Copy link": saves the card to the cloud, turns the share link on if it is off, and copies it.
- "Save now": shown when the card has unsaved changes, since the link shows the last cloud save.
- "New link" and "Turn off link", each after a confirm step.
- "Post to forum": saves the card to the cloud, then opens the New Post page with this save already chosen, showing only the page that was open in the editor.

All three need a logged-in user. A user who is not logged in gets the login menu.

## New post page

- Pick saves, and for each save the pages to show. A newly added save starts with one page: the page open in the editor when coming from "Post to forum", otherwise its first page with a preview.
- Slides can be reordered by drag and drop, with move buttons for keyboard users.
- Counters show saves (8 at most) and slides (16 at most).

## Post page card details

- Each slide shows the details of its own page only: the skills, passives and effects shown on that page, in the page's order. Hidden skills are left out.
- A preview page shows only the basics: name, title, splash art and stats.
- Name, title, splash art (with that page's position and zoom) and stats are on every slide. Effect links in skill text still open, since the popup knows every custom effect in the snapshot.
- Old slides with no page id use the first page.
- The edit page uses the same picker. Existing cards start with the slides they already show and stay as they are unless the owner presses "Update from save", which loads the latest pages of the save (Undo puts the old card back). The edit request sends the slides in order; old slides without a card are kept after them.

## Data

```csharp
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
    string Code;
    string Slug;
}

[Index(ShareCode, IsUnique = true)]
class Save                       // existing columns stay
{
    string? ShareCode;           // null when the share link is off
    bool IsShareRemoved;         // set by moderation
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
    Guid? PostCardId;            // FK PostCard, cascade delete; null for an old image-only slide
    Guid? PageId;                // page id inside the snapshot; null for an old image-only slide
    int Position;
    Guid ImageId;                // FK ImageObj, the page preview
}
```

- Existing posts get a new code and a slug from their title. Each existing card becomes one slide of its one page, matching today's images.

## Bugs found

- Fixed in phase 4: "Most viewed" sorted by the total number of posts, not by views. It now sorts by `Post.Views.Count`.

## Prototypes

As `docs/prototype-feature.md` asks, start with at least two prototypes as artifacts: the Share menu in the editor, and the New Post page with pages and slides.

## Tests

Follow `docs/testing.md`.

- Snapshot: has only skills visible on the chosen pages; has custom effects referenced by included text even when hidden or on other pages; leaves out other custom effects.
- Slide and save limits at and over 16 and 8.
- Saving a card does not change its posts; updating from the edit page does.
- A page added to the save is not added to the post; a deleted page drops its slide on update.
- Slug: Latin title, title with symbols, non-Latin title (code only), long title cut at a word boundary.
- `/post/<wrong-slug>-<code>` and `/post/<code>` redirect to the correct URL; `/post/<guid>` redirects permanently; an unknown code gives not found; a removed post gives gone.
- `/share/...` reads the save by its share code; a wrong or missing slug redirects; a turned off link gives not found; a removed link or banned author gives gone.
- Sharing the same save twice gives the same link; a new link changes the code; turning it off clears it.
- The shared card holds only skills shown on some page.
- "Post to forum" opens the New Post page with the save chosen.
- Reordering slides keeps the order after saving the post.
- The image cleanup job keeps preview images used by slides.
- "Most viewed" sorts by views (write the test before the fix).
