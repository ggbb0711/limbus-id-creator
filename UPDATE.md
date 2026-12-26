In the 2.0 update I want to:

Status legend: [x] done, [~] partially done, [ ] not started

Specs: [data model](docs/update-2.0/data-model.md), [editor](docs/update-2.0/editor.md), [sharing and posts](docs/update-2.0/sharing-and-posts.md). Mockup crops are in `docs/update-2.0/images/`.

Each UI phase starts with at least two prototypes, as `docs/prototype-feature.md` asks.

## Done before 2.0 planning

- [x] Card mode: horizontal (classic) and vertical, `CardLayout` enum, rendered by `previewBodies/`
- [x] Width and height sliders (`CardWidth`, `CardHeight` in `CardStylingSection`), to be moved onto pages in phase 1
- [x] Hide defense icon per defense skill (`ShowDefenseIcon`)
- [x] Right click or long press on a skill for delete, change type, move (`SkillContextMenu`, `SkillActionsDropdown`, `useSkillActions`)
- [x] Defense skills have clashable guard and clashable counter icons (`ClashableGuard`, `ClashableCounter` in `DEFENSE_TYPES`, icons in `public/Images/defense/`)
- [~] Posts link to saves through `PostCard` (`SaveId` + `SaveInfo` jsonb snapshot), and the editor shows linked posts (`LinkedPosts`)
    - Decision: keep extending `Post`. The old item "archive the old post table" is dropped

## Phase 1: data model

See [data-model.md](docs/update-2.0/data-model.md).

- [x] New tables `Save`, `SaveCard`, `Skill`, `SavePage`, `PageSkill`, with the enums and indexes in the spec
- [x] Skills of every type in one `Skill` table, with `Name` as a column and the rest as JSON
- [x] ID and EGO stats as JSON on `SaveCard`, validated per save type
- [x] One save controller, service and repository instead of the ID and EGO ones
- [x] Free-text fixed values become enums (sin affinity, damage type, defense type, skill frame, passive requirement, rarity, EGO level)
- [x] Rename `kind` to `type` everywhere (`PostCard.Kind`, `PostCardKind`, `PostSaveKind`, `editor.kind`, `KindEditor.tsx`)
- [x] Mental effects get an editable name, "Sanity Effects" by default
- [ ] Limits in `SaveRules` and `PageRules`, checked by the server: 40 skills, 20,000 characters per skill, 50 saves per user, 6 pages, 3 MB save requests
    - [x] 40 skills, 200-character skill names, 20,000 characters of effect text not counting `data:` images, 50 saves per user
    - [x] 6 pages, checked once pages can be edited in phase 2
    - [ ] 3 MB save requests, enforced only after `data:` images move to S3, since older saves can be larger
    - [ ] Full check of production for saves over a limit before enforcing
    - [x] Users already over 50 saves keep and edit them, but cannot create new ones until under 50
- [x] Raise `ImageUploadRules.MaxUnclaimedPerUser` from 50 to 100
- [x] Entity standards: EF Core 10, `TimestampedEntity` on every table, UTC `timestamp with time zone`, plural tables, configuration classes instead of attributes, no lazy loading
    - [x] Local rehearsal of `RepairKeys`, `SaveTables` and `EntityStandards`, up, down and up, from a clean and from a drifted schema
    - [ ] Batch the save copy in `SaveTables`: on a production copy it ran 99 minutes and the connection was reset
    - [ ] Rehearse all three on a fresh production branch, compare counts with the baseline, and time the time zone change on the large tables
- [ ] Migration
    - [x] Copy every save into one page with its current layout, size and splash position
    - [ ] Move `data:` images in effect text to S3, including custom keywords
    - [ ] Rehearse on `MigrationRehearsalConnection`, compare counts, then switch
    - [x] `migrateCardInfo.ts` upgrades local saves, card files and old post snapshots to pages (phase 2, with the editor)
    - [ ] Measure load time, save time and size of old and new tables
    - [ ] Drop the old tables one release later, freeing most of the 17 GB the skill tables use
- [ ] Reject `data:` images in effect text after the migration

## Phase 2: pages and the new editor layout

See [editor.md](docs/update-2.0/editor.md).

- [x] Follow the new ui design of the card in the figma folder (layout A)
    - [x] Top toolbar, left panel (General & Stats, Skills, Page Config), right skill panel
    - [x] Show or hide each side panel
    - [x] Page tabs at the bottom: add, switch, rename, delete, drag to reorder
- [x] Skills come from the shared pool; position and hidden status are per page
- [x] Skill grid with show/hide and delete per skill, add menu, skill search by name across every type
- [x] Page visibility and "Move to" in the skill panel and menu, drag and drop with keyboard alternatives
    - [x] Show/hide on the open page and "Move to" in the skill form and menu; move up, move down and move to as keyboard alternatives
    - [x] List the pages a skill is seen on in the skill panel
- [x] One preview per page on save, unchanged pages skipped
- [x] Download this page or all pages
- [x] Mobile layout: panels as drawers
- [x] Verify the icon has a fixed size and does not take up the whole thing in the vertical layout

## Phase 3: page display options and shortened skills

See [editor.md](docs/update-2.0/editor.md).

- [x] All page settings scoped to the open page: layout, width, height
- [x] Splash art beside, as background, or hidden, with position and zoom per page
- [x] Show/hide stat card (ID), sin cost and sin resistances (EGO)
- [x] Shortened skills in both layouts: title, sin affinity, coins with coin type; passives and effects by title
- [x] "Shorten all" and "Show all in full" for the open page
- [x] Preview page: active skills as tiles (label, frame, coins, title) and passives by title and label, with the stats; tiles and passives side by side 50/50 in vertical layout, stacked in horizontal layout, for IDs and EGOs

## Phase 4: share links and posting

See [sharing-and-posts.md](docs/update-2.0/sharing-and-posts.md).

- [x] `PostSlide` replaces `PostImage`: up to 8 saves and 16 slides per post, each slide one page of one save
    - [x] `PostSlide` table, `PostRules` limits, `slides` in the create request, migration `PostSlides` (local rehearsal up, down and up)
    - [x] Slides of image-only posts keep no card and no page (`PostCardId`, `PageId` nullable)
    - [x] Slides in the edit request, so the edit page can reorder them
- [x] Snapshot holds only skills visible on the chosen pages, plus custom effects their text refers to (for the status effect popup)
- [x] Post URLs with slug and code: `/post/<slug>-<code>`, wrong slugs and old `/post/<guid>` links redirect
- [x] Share links read the save directly at `/share/<slug>-<code>`: `Save.ShareCode`, `POST`/`DELETE API/Save/{type}/{id}/Share`, public `GET API/Save/Shared/{code}`, page without the recent IDs sidebar, comments and tags
    - [x] Turn off and new link; deleted save, turned off link give not found
    - [x] `Save.IsShareRemoved` and banned authors give gone (no admin tool yet)
- [x] Share button in the editor: "Copy link", "Save now", "New link", "Turn off link", "Post to forum" (opens the New Post page with the save chosen)
- [x] New post page: pick saves and their pages, drag to reorder slides
    - [x] Page chips per save and a slide strip with drag and move buttons (prototype A), saves and slides counters, for new posts
    - [x] The same picker on the edit page, with "Update from save" and Undo per card
    - [x] A new save starts with one page: the page open in the editor from "Post to forum", else its first page with a preview
- [x] Post page card details follow each slide's page: only that page's skills, stats only for a preview page
- [x] Push to update: user manually pushes the current save into the post snapshot
    - [x] "Update post" next to each linked post in the editor opens the edit page, where "Update from save" and "Save changes" write the new snapshot (no separate refresh endpoint)
    - [x] Share links read the save directly, so they need no "Update link"
- Decision: no live update for now; saving a card never changes a post
- [ ] Basic report and remove tools before share links launch, since they bring more user content (share links: admin tool for `Save.IsShareRemoved`)
- [x] Share page is a read-only editor (layout A): stats, skills with search, skill details, page switching; no editing
- Decision: the share page has no ads for now, like the editor

## Phase 5: forum, moderation and community

- [ ] Fix the current forum posting system, add likes and social currency
    - Current: there is no reaction entity; the unused `Reaction.cs` was removed in phase 1
    - [ ] Fix the current posting system
        - [x] "Most viewed" sorts by the total post count, not by views (`PostService.cs:38`), fixed in phase 4
    - [ ] Likes on posts
        - [ ] Add a `PostLike` entity, one like per user per post, with `DbSet` and migration
        - [ ] Like / unlike endpoint on `PostController`
        - [ ] Like count on post page and forum list items, show whether the current user liked it
        - [ ] Sort forum by most liked (`PostSortOption`)
    - [ ] Social currency
        - [ ] Decide the currency, how it is earned (e.g. likes received on posts) and what it is used for (e.g. profile badge, rank)
        - [ ] Store the balance on `User` or in a ledger table so it can be audited and reversed
        - [ ] Remove currency when a like is removed, or when a post is removed by moderation
        - [ ] Anti abuse: no self likes, limits for new/banned accounts
        - [ ] Show the balance on the user profile
- [ ] Implement admin dash, moderation
    - Current: only `IsActive` / `IsRemoved` flags on `User` and `Post` plus the related `ApiErrors`, nothing can set them
    - [ ] Must have an ultimate admin that can give other admins rules, and rights on what to do
    - [ ] Can view/ban/remove post/user
    - [ ] Can view report from post and suchs
    - [ ] View feedbacks
- [ ] Must have a pipeline for images to stop inapporiate images from uploading, and also have a automatic ai for text on forum things like text post, description, comment, and user name
    - [ ] Image moderation pipeline in the upload flow
    - [ ] AI text moderation for text post, description, comment, and user name
- [ ] Add proper news and patch notes
    - Current: only the blog exists (`features/blog/`, markdown in `content/blog/`), it has guides but no news or patch notes
    - [ ] News page for announcements
    - [ ] Patch notes page, one entry per release (version, date, changes)
    - [ ] Show the latest news / patch note on the site (e.g. home page or header)
    - [ ] Workflow to push the patch note
        - [ ] Write the patch note in one place (e.g. a markdown file per version)
        - [ ] GitHub Actions workflow (next to `.github/workflows/ci.yml`) that publishes the patch note on release
        - [ ] Also post the patch note to the Discord announcements channel
- [ ] Create and add a Discord server for better communication
    - Current: only a personal Discord handle in `config/siteLinks.ts`, no server
    - [ ] Create the Discord server
        - [ ] General room
        - [ ] Forum channel for bugs
        - [ ] Suggestion room
        - [ ] Announcements / patch notes channel (target of the patch note workflow)
    - [ ] Add the Discord invite link to `config/siteLinks.ts` and show it on the site (header/footer, about, contact)

## Open questions

None. Add new ones here.
