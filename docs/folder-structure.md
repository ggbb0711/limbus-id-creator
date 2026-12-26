# Folder structure

A map of the repo for finding existing code and placing new code. Keep it in sync: any change that adds, moves, renames or deletes a folder, feature, service, controller, repository or background service must update this file in the same change.

## Top level

| Path | What |
|---|---|
| `id-creator/` | Next.js frontend |
| `id-creator/StatusEffectScrapping/` | Standalone Node scraper for status effect data (`scrape.js`, `downloadAndUpdate.js`; run from inside the folder). `updateBlog.js` (`npm run update-blog`, also run at the end of `downloadAndUpdate.js`) regenerates the keyword reference tables in `content/blog/keywords-and-status-effects.md` from the data. Shared paths live in `constants.js`. Scrapes icon, name and plain-text description from the wiki. Output feeds `id-creator/src/features/cardCreator/utils/keywords/baseStatusEffects/` (`statuses/buff.json`, `debuff.json`, `neutral.json`, plus `triggers.json`), where every entry is a `StatusEffectInfo` (`key`, `name`, `image` as the real file path, `color` as a CSS value, plain-text `description`) |
| `id-creator-server/` | ASP.NET Core backend (`id-creator-server.slnx`) |
| `id-creator-server/Server/` | Backend source |
| `id-creator-server/Server.Tests/` | Backend xUnit tests |
| `package.json` (root) | All run / test / lint scripts for both sides |
| `docs/` | Project docs: `folder-structure.md` (this file), `coding-standard.md`, `testing.md`, `prototype-feature.md`, `deployment.md`. `update-2.0/` holds the 2.0 specs (`data-model.md`, `editor.md`, `sharing-and-posts.md`) and mockup crops in `images/` |
| `UPDATE.md` (root) | 2.0 checklist, ordered by phase, linking to the specs in `docs/update-2.0/` |

---

## Backend: `id-creator-server/Server`

Organized as vertical slices: one folder per feature under `Features/`, cross-feature code under `Shared/`.

### Entry point

`Program.cs` holds everything that wires the app together:
- DI registration for every repository, service and background service (`AddScoped<IX, X>`, `AddSingleton`, `AddHostedService`)
- JWT auth, the `SameUser` authorization policy, CORS
- JSON converters, model binder providers, exception handlers, middleware pipeline

A new service or repository is not usable until it is registered here.

### Feature folder layout

Every feature in `Features/<Feature>/` follows the same shape (only the sub-folders it needs):

| Path | Contents |
|---|---|
| `<Feature>Controller.cs` | HTTP endpoints |
| `DTO/` | Request/response DTOs, FluentValidation validators (defined in the request DTO file, e.g. `Post/DTO/PostRequestDTO.cs`), AutoMapper `*Profile.cs` |
| `Service/` | `I<X>Service.cs` interface + `<X>Service.cs` business logic |
| `Repository/` | `I<X>Repository.cs` interface + implementation, `Search*Option.cs` / `Search*Params.cs` query objects |
| `Background/` | `BackgroundService` classes (registered with `AddHostedService`) |
| `Enum/` | Feature-local enums |
| `JsonConverter/` | Feature-local System.Text.Json converters |

Namespace matches the path: `Server.Features.<Feature>.<SubFolder>`.

### Where to find things (backend)

| Need | Location |
|---|---|
| Login, Google OAuth, JWT, refresh, cookies, sessions | `Features/Auth/` — `AuthController.cs`, `Service/GoogleOAuthService.cs`, `Service/JwtTokenService.cs`, `Service/SessionService.cs`, `Service/CookieSessionService.cs`, `Repository/SessionRepository.cs`, `Background/DeleteExpiredSessionsBackgroundService.cs`. `SessionService.GetActiveSession` returns null for a missing, expired or inactive-user session |
| Saving ID / EGO cards (cloud save) | `Features/SaveInfo/` — `SaveController.cs` serves both card types under `API/Save/{type}` (`Identity` or `Ego`): get, list, `DELETE {saveId}` and rename are shared, create and update have one action per type (`POST`/`PUT API/Save/Identity` and `API/Save/Ego`) so each body gets its own validator. `Service/SaveService.cs`, `Repository/SaveRepository.cs` (`GetWithCard`, `ReplaceCard` syncs skills and pages by id, and only rewrites JSON that changed). Tables are `Shared/Model/Save.cs`, `SaveCard.cs`, `Skill.cs`, `SavePage.cs`, `PageSkill.cs`; stats and skill data are JSON written through `Data/SaveData.cs` (`SaveJson`). `DTO/SaveDtoMapper.cs` turns the old request and response DTOs into these tables and back (`IdentitySaveMapper`, `EgoSaveMapper`; each request page, with its own preview, becomes a `SavePage`). Fixed values are enums in `Enum/`. Limits are `SaveRules` and `PageRules` in `SaveRules.cs`, checked by `CardRequestValidator` in `DTO/SavedInfoRequestDTO.cs`; creating a save past `MaxSavesPerUser` gives 409 `SAVE_LIMIT_REACHED`. The server owns `SaveTime`; an update with a stale `ExpectedSaveTime` gives 409 `SAVE_CONFLICT`. Rename is `PATCH API/Save/{type}/{saveId}/name` with `DTO/RenameSaveRequestDTO.cs`. Share links: `POST API/Save/{type}/{saveId}/Share` turns the link on (`?newCode=true` makes a new one), `DELETE` turns it off, public `GET API/Save/Shared/{code}` returns `SharedSaveResponseDTO` with the card from `IPostCardBuilder.ShownCard` (skills shown on some page only); `Save.ShareCode` and `Save.IsShareRemoved`, slug from `PostRules.Slug` of the save name. `SaveTime` is the content save time, used for the conflict check and the list order; a rename only moves `UpdatedAt`. The old save tables stay in the database until the migration is checked, but the code no longer maps them |
| Posts, post cards, slides, post views, edit/delete post | `Features/Post/` — `PostController.cs` (create with optional `slides`, get by id or `Code/{code}`, list, `PUT` edit with optional ordered `slides` (kept card by `cardId` + `pageId`, new or updated save by `saveId` + `pageId`), `DELETE` soft delete via `IsRemoved`, `{id}/Refresh` pushes the current saves into the post and adds the pages listed in `addPageIds`; author only where it changes a post), `PostRules.cs` (8 saves, 16 slides, `Slug`, `NewCode`), `DTO/PostUpdateRequestDTO.cs`, `Service/PostService.cs`, `Service/PostCardBuilder.cs` (a `PostCard` and its `PostSlide`s from a save and its chosen pages; the snapshot keeps only skills shown on those pages plus custom effects their text uses; `RefreshAsync` rewrites snapshots, drops slides of deleted pages and adds new pages only when asked), `DTO/PostProfile.cs` (`Slides` from `Post.Slides` in order, each with its card, and `HasCards` on `PostResponseDTO`; list items use `PostListItemDTO` with `HasCards` from the `PostProfile.PostIdsWithCards` mapping item), `Service/PostViewService.cs`, `Repository/PostRepository.cs` (`GetByCode`), `Enum/PostSortOption.cs` |
| Comments | `Features/Comment/` |
| Image files, upload and delete lifecycle | `Shared/Model/ImageObj.cs` is one row per stored file (`StorageKey` in the bucket or `SourceUrl` for static and external images, `Status` from `Features/Images/Enum/ImageStatus.cs`); saves, users and post cards reference it by foreign key, posts through `Shared/Model/PostSlide.cs` and post cards through `Shared/Model/PostCardImage.cs`. `Features/Images/`: `UploadsController.cs` (`POST /API/Uploads` signs direct-to-S3 uploads), `Service/ImageUploadService.cs` (creates `Issued` file rows with presigned POSTs, reuses a user's file with the same hash), `Service/ImageResolveService.cs` (turns the `url -> file id` map of a save or the profile icon id into checked file rows), `Service/ImageObjService.cs` (`DeleteUnreferencedImages` removes rows nothing references and their S3 objects), `Repository/ImageObjRepository.cs` (`FindUnreferenced`, `DeleteIfUnreferenced`), `ImageUploadRules.cs` (size limits per `Enum/ImagePurpose.cs`, expiry, rate limit), `Background/DeleteImagesBackgroundService.cs` (the sweeper), `Background/UploadImagesBackgroundService.cs` (legacy base64 rows only), both built on `Shared/Background/PeriodicBackgroundService.cs`, which runs `DoWork` in a new scope on a timer. The slot list of a save is `Shared/Model/Interface/SaveImages.cs`. S3 access in `Shared/CloudStorage/Service/AWSS3Service.cs` (`IImageStorage`), public URL host in `Shared/CloudStorage/ImageHost.cs`. Bucket setup is in the README |
| User profile | `Features/User/` |

### Shared (`Server/Shared`)

| Path | Contents |
|---|---|
| `Config/EnvironmentVariables.cs` | Every backend env var. Values come from `Server/.env` (loaded by DotNetEnv). Add new vars here |
| `Model/` | All EF Core entities (`Post.cs`, `User.cs`, `Save.cs`, …) as plain classes with no attributes. Every table inherits `TimestampedEntity.cs` (`CreatedAt`, `UpdatedAt`), except the link rows `PageSkill` and `PostCardImage`. `Model/Interface/` for shared entity interfaces |
| `Database/ServerDbContext.cs` | Plural `DbSet`s (they name the tables). `OnModelCreating` only applies the configurations |
| `Database/Configuration/` | One `<Entity>Configuration.cs` (`IEntityTypeConfiguration<T>`) per entity: keys, indexes, conversions, JSON columns and relationships |
| `Database/TimestampInterceptor.cs` | Sets `CreatedAt` and `UpdatedAt` from the injected `TimeProvider` on every save. Never set them by hand |
| `Exception/ApiErrors.cs` | Error codes and messages (constants). Typed exceptions (`NotFoundException`, `ForbiddenException`, …) live beside it |
| `Repository/Repository.cs` | Generic base repository (`IRepository`). There is no lazy loading: a repository overrides `Query` to `Include` the navigations its callers read, and every base read starts from `Query` |
| `Http/` | `ApiResponse.cs` response envelope, `RepositoryGetParams.cs` |
| `Middleware/` | `GlobalExceptionHandler.cs` and API exception handling |
| `Filter/` | `ValidationFilter.cs` |
| `Authorization/` | `SameUserRequirement.cs` (SameUser policy), `ClaimsPrincipalExtensions.cs` (`User.GetRequiredUserId()` / `User.TryGetUserId(out id)` — read the logged-in user id from the JWT `sub` claim; use these instead of parsing claims in controllers) |
| `CloudStorage/Service/` | S3 access in `AWSS3Service.cs`: upload/delete (`IUploadService`, `IDeleteService`) and `IImageStorage` (presigned POST, public URL and object key mapping, webp check, claimed tag) |
| `Background/` | `PeriodicBackgroundService.cs`: base class for timer workers, runs `DoWork` in a fresh scope and logs failures |

### Other backend files

| Path | Contents |
|---|---|
| `Migrations/` | EF Core migrations. Generated by `dotnet ef`; never hand-edit |
| `appsettings*.json` | Logging only; app config is in env vars |
| `docker-compose*.yml`, `rabbitmq/` | Local Postgres / RabbitMQ |
| `dockerfile`, `Dockerfile.koyeb` | Deployment images |

### Backend tests

`Server.Tests/` mirrors `Server/` path for path. File name is `<ClassName>Test.cs`.
Example: `Server/Features/Post/Service/PostService.cs` → `Server.Tests/Features/Post/Service/PostServiceTest.cs`.
Shared helpers: `Features/SaveInfo/MockDatabase.cs` (in-memory `ServerDbContext` with the `TimestampInterceptor`) and `Shared/FixedClock.cs` (a `TimeProvider` with a set time, for code that reads the clock).
What to test: see `docs/testing.md`.

---

## Frontend: `id-creator/src`

Next.js App Router for routes, feature folders for everything else.

### Imports

Use the tsconfig path aliases, never long relative paths: `api/*`, `assets/*`, `components/*`, `config/*`, `features/*`, `hooks/*`, `stores/*`, `styles/*`, `types/*`, `utils/*`.

### Routes: `app/`

Routes only, kept thin. A `page.tsx` sets `metadata` / `revalidate`, fetches server data through `features/<x>/api/server/`, and renders a component from `features/`. No business logic here.

Don't put a `loading.tsx` in or above a route whose `page.tsx` calls `notFound()`. It streams the page with HTTP 200 before `notFound()` runs, so missing items become soft 404s. `app/notFoundStatus.test.ts` enforces this.

There are two 404 pages. `app/(site)/not-found.tsx` is shown when a page inside `(site)` calls `notFound()`; it renders only `NotFoundPage`, because the `(site)` layout already adds the header and footer. `app/not-found.tsx` is shown for URLs that match no route; it wraps `NotFoundPage` in `SiteShell` itself.

| Path | Route |
|---|---|
| `app/(site)/` | Pages inside the site shell: `forum`, `post/[postKey]`, `post/[postKey]/edit`, `new-post`, `user/[userId]`, `blog`, `blog/[slug]`, `about`, `contact`, `privacy-policy`, `terms-of-service`, home `page.tsx` |
| `app/creator/identity`, `app/creator/ego` | Card editor |
| `app/share/[shareKey]` | A shared save, read live, in the read-only editor, not indexed; its own `layout.tsx` (site shell without footer) |
| `app/layout.tsx`, `app/providers.tsx` | Root layout and client providers |
| `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts` | SEO / PWA metadata |

### Feature folder layout

`features/<feature>/` contains only the sub-folders it needs:

| Path | Contents |
|---|---|
| `api/` | Client RTK Query endpoints via `BaseApi.injectEndpoints` (e.g. `PostApi.ts`) |
| `api/server/` | Server-only fetchers (`import 'server-only'`) using `api/server/serverFetch` |
| `components/<name>/` | Feature components, one folder each (`.tsx` + `.css` + tests) |
| `<name>Page/` | Page-level components rendered by `app/` routes (e.g. `postPage/`, `newPostPage/`) |
| `hooks/`, `types/`, `utils/`, `stores/` | Feature-local hooks, types, helpers, Redux slices |
| `index.ts` | Barrel of the feature's public exports |

Importing one name from a barrel can pull every module it re-exports into the client bundle. Keep plain data that another feature needs out of a heavy barrel: put it in shared code instead. Example: sinner definitions live in `config/sinners.ts` because `features/post` tag chips (home, forum) need them, and importing them through `features/cardCreator` used to ship `CardSummary` and all status-effect data to those pages. Same for client components and `utils/htmlUtils.ts` (sanitize-html, html-to-text): code that only needs a post url imports the shared `utils/postUrl.ts`, not `postMetadata.ts`.

### Where to find things (frontend)

| Need | Location |
|---|---|
| Card editor (ID / EGO) | `features/cardCreator/` — `pages/` (`CreatorClient.tsx`, `CardEditor.tsx`, `CardViewer.tsx`: the editor in read-only mode for share links, with its own store; `contexts/ReadOnlyContext.tsx` (`ReadOnlyProvider`, `useReadOnly`, `EditOnly` hides styling-only inputs) is read by the input pages, `LeftPanel` and `RightPanel` (which lock and grey out their inputs in a disabled fieldset), the icon pickers (`IconOptionPicker`, sin affinity, damage type, defense type: clicks ignored, greyed out) and the effect editor; `CardPreview`, `SkillGrid`, `PageTabs` and `SkillDetailContainer` take `readOnly`), `editors/` (`idEditor.ts`, `egoEditor.ts`), layout A in `pages/CardEditor.tsx`: `components/editorPanels/` (`LeftPanel.tsx` with the General & Stats, Skills and Page Config tabs, `RightPanel.tsx` with the selected skill form, both resizable through `usePanelResize.ts`; both are drawers under 768px, toggled from the save toolbar; the footer under them holds the reset button and the page tabs), `components/skillGrid/SkillGrid.tsx` (skills by type with show/hide on the open page, delete, add menu and name search across every type), `components/pageTabs/` (bar under the preview), `components/inputTab/` (form; `inputStatPage/InfoStatPage.tsx` is General & Stats with the splash art placement for the open page, `inputStatPage/PageConfigPage.tsx` is Page Config with splash art mode, hidden stats and "Shorten all"; `inputStatPage/cardStylingSection/` holds the Page Config accordion for the open page: horizontal/vertical layout and the width/height sliders; `inputStatPage/sinnerSplashArtRepositionInput/` holds the drag/zoom circle and `SplashArtTransformFields` for typed X, Y, scale and reset of the open page, scale range `SPLASH_ART_SCALE` in `constants.ts`), `components/card/` (preview; `CardPreview.tsx` draws the open page and holds `PageCaptureHost`, which renders any page off screen for its save preview and for "Download all pages"; `previewBodies/` render the horizontal and vertical layouts with the page's splash art mode and hidden stats; each `sections/` component takes a `SkillDisplay` (`Full`, `Short`, or `Preview` for a preview page tile; `constants.ts`), and `SkillDetailContainer` lays out preview pages), `skills/SkillRegistry.tsx` (`renderCard(skill, display)`), `stores/` (`IdInfoSlice.ts`, `EgoInfoSlice.ts`, `SaveJobSlice.ts`, `SettingMenuSlice.ts` with the `SettingMenuTab` enum) |
| Pages (one card, up to `MAX_PAGES` layouts) | `features/cardCreator/types/ICardPage.ts` (`ICardPage`, `PageSkill`, `createPage`), `utils/card/pages.ts` (`viewPage` builds the `CardView` a preview draws: the card plus the page layout and its visible skills in page order; `findPage`, `nextPageName`, `copyPage`, `syncPageSkills`, `pagesUsingSkill`, `pagePreviewHash`), page reducers and `pageId` (the open page, outside the card so it does not mark it unsaved) in `stores/createCardSlice.ts`, `pageActions`, `selectOpenPage` and `selectPageView` in `editors/CardEditorDefinition.ts`, `useOpenPage` in `hooks/useCardInfo.ts`, page tabs (add, open, rename, move, delete, drag to reorder) in `components/pageTabs/PageTabs.tsx`. Old cards become one page in `utils/save/migrateCardInfo.ts` (`migratePages`) |
| Skill actions (change type, move up/down, delete, reorder) | `features/cardCreator/hooks/useSkillActions.ts` (every move, delete, type change and show/hide; moves and hiding act on the open page, by skill id; keeps the open tab on the skill being edited through `contexts/ActiveTabContext.tsx`, provided in `pages/CardEditor.tsx`), `components/skillActionsMenu/SkillActionsMenu.tsx` (one item list shown as `SkillActionsDropdown` in the `components/shared/SkillPageShell.tsx` header and as `SkillContextMenu` on right-click or long-press of a preview skill in `components/card/components/skillDetailContainer/`), `types/SkillActions.ts` (`MoveDirection`, `SkillActionsProps`). Skills reorder by drag and drop on the card; react-dnd item types are `DndItemType` in `constants.ts`, and `components/card/components/dragAndDroppableSkill/DragAndDroppableSkillPreviewLayer.tsx` draws the drag preview |
| Card file export / import (JSON) | `features/cardCreator/utils/save/cardFile.ts` (`serializeCardFile` writes `{ format, cardType, schemaVersion, card }` without `imageIds`, `parseCardFile` checks format and card type, `cardFileName`); the card then loads through the editor's `migrate`, where `migrateSkills` replaces missing, non-UUID or duplicate skill `inputId`s. The backend rejects duplicate skill input ids with `CardRequestValidator` in `Features/SaveInfo/DTO/SavedInfoRequestDTO.cs`. Format constants `CARD_FILE_FORMAT`, `CARD_FILE_EXTENSION` in `constants.ts`, size limit `appConfig.limits.card.importMaxBytes` |
| Local save (IndexedDB / Dexie) | `features/cardCreator/utils/save/indexDB/`, `features/cardCreator/utils/save/`, `features/cardCreator/hooks/useSaveLocal.ts` (list, load, delete); creating, overwriting and renaming go through `utils/save/runCloudSave.ts` (`requestSave`, `requestRename` with `SaveLocation.Local`) |
| Cloud save | `features/cardCreator/api/SaveInfoApi.ts` (JSON body, `renameSave` PATCH), `features/cardCreator/utils/save/prepareCloudSave.ts` (`createThumbnail` renders a preview; `prepareCloudSave` uploads one preview per page, keyed by `pagePreviewHash` so an unchanged page reuses its last upload, then base64 images and remote images the card has no file id for, skipping files an earlier attempt uploaded, and returns a copy of the save pointing at the uploaded URLs with a rebuilt `imageIds` map) |
| Background save queue | `features/cardCreator/stores/SaveJobSlice.ts` (jobs, `SaveJobStatus`, coalescing), `features/cardCreator/utils/save/runCloudSave.ts` (thunks `requestSave`, `requestRename`, `retrySaveJob`, `overwriteAnyway`, `dismissSaveJob`; capture, upload, commit), `features/cardCreator/hooks/useBeforeUnloadWhileSaving.ts` |
| Active save and unsaved marker | `features/cardCreator/stores/createCardSlice.ts` (`activeSaves` per `SaveLocation`, `saveLocation`), `editors/CardEditorDefinition.ts` (`selectActiveSave`, `selectSaveLocation`, memoized `selectIsUnsaved`), `utils/save/hashCard.ts`; `SaveLocation` is in `constants.ts`. `hooks/usePersistCurrentCard.ts` stores the open card and its `activeSaves` in one IndexedDB record and restores both after a refresh. A cloud link holds its owner's `userId`, and `selectActiveSave` hides it from anyone else. `hooks/useCheckRestoredSave.ts` compares a restored cloud save with the server once and lets `CardEditor.tsx` offer a newer version |
| Save toolbar and save status | `features/cardCreator/components/saveToolbar/SaveToolbar.tsx` (sticky under the header: left and right panel toggles, CLOUD/LOCAL switch, save name, rename, Save split button (on small screens the arrow is hidden and Save opens the menu; every toolbar menu opens under its button and `keepOnScreen` shifts it back inside the screen), Share (opens `features/cardCreator/components/shareDialog/ShareDialog.tsx`: saves to the cloud with `ensureCloudSave` in `utils/save/runCloudSave.ts`, then turns on and copies the save's share link, makes a new link, turns it off, or opens `/new-post?save=<id>&type=<type>`; logged-out users get the login menu), Settings, File menu to export the open card as JSON and import it back, Download, collapse, Ctrl+S and Ctrl+Shift+S), `features/cardCreator/components/saveStatusPill/SaveStatusPill.tsx` (rendered through `AlertRegionPortal`) |
| Status effects / keywords | `features/cardCreator/utils/keywords/` (`keywords.ts`: chip html builders `statusEffectHtml`, `triggerHtml`, `coinHtml`, `coinIconHtml`, `coinEffectHtml`, shared by base and custom effects; `BaseStatusEffect.ts`: loads the data as `baseStatusEffectInfos`, builds the `baseStatusEffect` keyword html map and generates `coin_N`, `coin_N_unbreakable`, `coin_N_excision`; `statusEffectClipboard.ts`: copy status effects as their names, paste them back into the skill editor as `[keyword]` (saved id spans resolve by base key or `data-name`), `keywordKeyFinder` matches a chip to its key; `statusEffectIds.ts`: the id format `base:<key>` / `ce:<inputId>[:coin_N]`, the saved span `<span data-status-effect="<id>" data-name="..."></span>`, `findCustomEffectUsages` and `customCoinIdAt`; `statusEffectIndex.ts`: `buildStatusEffectIndex` maps ids and keywords to name, chip html and popup info, `renderStatusEffects` fills ids in for display; `legacyStatusEffects.ts`: `migrateLegacyStatusEffects` converts old inline chips and refreshes saved names when a card is loaded. Custom keywords stay inline html) |
| Status effect popup (click an effect in skill text) | `features/cardCreator/components/statusEffectPopup/` (Floating UI popup), `features/cardCreator/contexts/StatusEffectContext.tsx` (`StatusEffectProvider` holds the status effects of the card by id, `useStatusEffectData` gives `get`, `idForKeyword` and `render`), `features/cardCreator/contexts/StatusEffectPopupContext.tsx` (`StatusEffectPopupProvider` wraps `StatusEffectProvider`, `useStatusEffectPopup`), the skill editor draws status effects with `components/inputTab/components/tipTapEditor/extensions/StatusEffectChipView.tsx` and copies them with their chip html through the `clipboardSerializer` in `TipTapEditor.tsx`, `features/cardCreator/types/StatusEffectInfo.ts` (`fromCustomEffect`). Shows custom effects first, then base effects with a description (`keywordKeyFinder` on `baseStatusEffect`, then `baseStatusEffectInfoOf`). Provided in `pages/CardEditor.tsx` (wraps input tabs + preview) and `components/cardSummary/CardSummary.tsx`; clicks handled in `components/card/components/skillEffect/SkillEffect.tsx` and `components/inputTab/components/tipTapEditor/TipTapEditor.tsx` |
| Card summary on the post page (header, splash art, stats, skill tabs) | `features/cardCreator/components/cardSummary/` — `CardSummary.tsx` (with `pageId`, one slide's page: only the skills shown on that page, none on a preview page; name, title, splash art and stats always), `SummarySplashArt.tsx` (splash art under the header; EGO reuses `SplashArt variant="ego"` in a scaled circle; click opens `components/ui/imageViewer/`) |
| Posts, comments, new post, edit/delete post | `features/post/` — `api/PostApi.ts`, `api/CommentApi.ts`, `api/server/posts.ts`, `api/server/revalidatePost.ts` (server action that refreshes cached post/list pages), `newPostPage/` (create and edit form; both pick pages and order slides with `newPostPage/SlidePicker.tsx`, logic in `utils/newPost.ts`; the edit page starts from `pickFromPost`, keeps untouched cards by id and can copy a card's latest save with "Update from save"; `?save=<id>&type=<type>&page=<pageId>` starts with that save and only that page), `editPostPage/`, `components/postOwnerActions/` (author-only Edit/Delete), `postPage/`, `sharePage/SharePage.tsx` (the `/share` page of a save: name, author and save date bar over `CardViewer` from `features/cardCreator`), `api/server/shares.ts` (`loadSharedSaveForRoute`: 404 for an unknown or turned off code, 308 to the url with the current save name), `api/server/ShareSocialImage.tsx`, `api/server/postRoute.ts` (`loadPostForRoute`: 308 to the canonical url for a wrong slug, a code alone or an old guid link), `utils/postMetadata.ts` (server-side page metadata). Post urls are built only by `utils/postUrl.ts` (shared) |
| Forum listing / search | `features/forum/` (`ForumPage.tsx`: the shared post filters plus the new post button). The search, tag filter and sort are shared with the profile page: `features/post/components/postFilters/PostFilters.tsx` (controls), `features/post/hooks/usePostFilters.ts` (filters in the url as `?q=&tag=&sort=&page=`, debounced search), `features/post/utils/postFilterQuery.ts` (parse and build the query) |
| User profile | `features/user/` (`userPage/UserPage.tsx`: profile card and the user's posts with the same `PostFilters` as the forum, open to everyone) |
| Blog | `features/blog/`, markdown in `content/blog/` |
| About / contact / legal pages | `features/static/` |
| Auth (client) | `api/AuthApi.ts`, `stores/slices/AuthSlice.ts`, `hooks/useAuth.ts`, `components/authBootstrap/`, `components/loginMenu/` |

### Shared (cross-feature only)

| Path | Contents |
|---|---|
| `api/` | `BaseApi.ts` (RTK Query base), `UploadApi.ts` (`POST /Uploads`), `errorCodes.ts` (mirrors backend `ApiErrors`), `errorMiddleware.ts`, `getApiErrorMessage.ts`, `server/serverFetch.ts` |
| `config/imageUpload.ts` | `ImagePurpose` and `MAX_STORED_IMAGE_BYTES`: the size an image is compressed to before upload, per purpose. Mirrors the backend `ImageUploadRules.MaxBytes`, so it is fixed and not read from env. The sizes a user may pick before compression stay in `appConfig.limits.upload` |
| `utils/image/` | `uploadImages.ts` (hash, request upload slots, send to S3 with retries, returns each image's url and file id, `ImageUploadError`), `compressImage.ts` (also `ensureWebp`: detects the format with `file-type` and re-encodes with the lazily loaded `@jsquash/webp` WASM encoder when the browser, such as Safari, cannot make WebP and returns another format; the server only accepts real WebP), `getImageDimensions.ts`; used by cloud saves and the profile picture. `staticImageUrl.ts`: `staticImageUrl` and `staticImageHtml` point `/Images/...` at `NEXT_PUBLIC_ASSET_URL` where an image or card html is shown, `storedStaticImagePath` turns it back (used by `sanitizeCardHtml`). Card data always stores `/Images/...` |
| `config/env.client.ts` | `clientEnv` and `appConfig`: all app constants (limits, paging, timings, largest image a user may pick per field) read from `NEXT_PUBLIC_*` with defaults |
| `config/sinners.ts` | `SINNER_DEFINITIONS`, `SinnerKey`, `sinnerIconSrc`: sinner keys, labels, tag names and colors shared by the card creator and post tags |
| `config/env.server.ts` | `serverEnv`, `serverConfig` (server-only: API URL, revalidate, timeouts) |
| `config/cardHtml.ts` | `CardHtmlAttribute`: the `data-*` attribute names used in card effect html (status effect id, saved name, custom coin effect), shared by the card creator and `utils/htmlUtils.ts` |
| `config/` (other) | `readEnv.ts`, `siteMetadata.ts`, `navLinks.ts`, `siteLinks.ts` |
| `components/ui/` | Generic UI primitives (dialog, dropDown, spinner, busyButton, tabs, pagination, imageViewer, …). `imageViewer/ImageViewer.tsx` is the fullscreen zoom/pan image viewer used by the post carousel and the card summary splash art. Primitives may wrap Radix (`@radix-ui/*`, e.g. `tabs/Tabs.tsx`); wrap Radix here and import the wrapper from features, never Radix directly. `contextMenu/ContextMenu.tsx` (right-click and long-press) and `dropdownMenu/DropdownMenu.tsx` expose the same `MenuParts` (`menu/MenuParts.ts`, styles in `menu/Menu.css`), so one item list can render in either |
| `components/layout/` | `SiteShell.tsx`, header, footer |
| `components/` (other) | App-wide components (ads, alertPopUp, errorBoundary, …). `alertPopUp/AlertRegion.tsx` provides the bottom alert region and `AlertRegionPortal`, which renders content (the save pill) under the alerts. `ads/AdsenseScript.tsx` loads AdSense and renders only on ad-eligible content pages; `ads/MonumetricAd.tsx` shows one Monumetric unit and refills it after navigation; unit ids and the minimum screen size of a unit are in `ads/monumetricUnits.ts`, and a unit may appear only once per page. `ads/FooterAd.tsx` renders the footer unit once in `app/layout.tsx` and publishes its height as `--footer-ad-height`. `ads/MonumetricScript.tsx` loads the Monumetric script in `app/layout.tsx` and keeps the visitor location when Monumetric's second script overwrites it with the `USER_GEOS_MACRO` placeholder |
| `stores/` | `AppStore.ts`, `StoreProvider.tsx`, `slices/` (Alert, Auth, Ui) |
| `hooks/`, `utils/`, `types/` | Shared hooks (e.g. `hooks/useCarouselIndex.ts`, used by the post carousel and the image viewer), helpers, types. `utils/postUrl.ts` builds every post url (`postPath`, `postEditPath`, `absolutePostUrl`) and share url (`sharePath`, `absoluteShareUrl`), and reads url keys (`resolvePostKey`, `postApiPath`, `codeOfKey`) |
| `styles/`, `assets/` | Global CSS, fonts, bundled icons/images |

Env values live in `id-creator/.env` and are documented in `id-creator/.env.example`. Static public files (`ads.txt`, `Images/`) live in `id-creator/public/`. In production `public/Images` is served from S3 (`s3://limbus-id-creator/static/Images`) through CloudFront at `NEXT_PUBLIC_ASSET_URL`, and both `netlify.toml` and `infra/edgeRules.ts` redirect `/Images/*` and `/creator/Images/*` there. After adding or changing images (for example after running `StatusEffectScrapping`), upload them with `npm run frontend:assets:sync` from the repo root (needs the AWS CLI with the sync user's credentials).
Frontend root config: `next.config.ts`, `sst.config.ts` (AWS resources), `open-next.config.ts` (turns the build into Lambda and S3 files), `netlify.toml` (until the move to AWS is finished), `jest.config.ts`, `eslint.config.mjs`.
`infra/` holds what `sst.config.ts` uses: `edgeRules.ts` (CloudFront Function code: 404 for scanner probes, image redirects; keep in step with `netlify.toml`) and `siteEnvironment.ts` (which env vars reach the site, checked before a deploy).
Deploys: `.github/workflows/deploy.yml` and `docs/deployment.md`.

### Frontend tests

Co-located: `X.test.ts(x)` next to `X.ts(x)`.
What to test: see `docs/testing.md`.

---

## Rules: add, update, delete

### Placement

- Used by one feature → inside that feature folder.
- Used by two or more features → the matching shared folder (`components/`, `hooks/`, `utils/`, `Shared/`, …).
- Never put logic in `app/` (frontend) or in controllers beyond request/response handling (backend).

### Add a backend feature

1. Create `Features/<Name>/` with `<Name>Controller.cs`, `DTO/`, `Service/`, `Repository/` (plus `Background/`, `Enum/` if needed). Namespace `Server.Features.<Name>.<SubFolder>`.
2. Interfaces next to implementations: `I<Name>Service.cs` / `<Name>Service.cs`, `I<Name>Repository.cs` / `<Name>Repository.cs`.
3. New entity → `Shared/Model/<Entity>.cs` inheriting `TimestampedEntity`, `Shared/Database/Configuration/<Entity>Configuration.cs`, and a plural `DbSet` in `Shared/Database/ServerDbContext.cs`.
4. Register every interface/implementation (and hosted service) in `Program.cs`.
5. New error codes → `Shared/Exception/ApiErrors.cs` (and mirror in frontend `api/errorCodes.ts`).
6. New env vars → `Shared/Config/EnvironmentVariables.cs`.
7. Schema change → from `id-creator-server/Server` run `dotnet ef migrations add <Name>`, then `npm run db:migrate` from the repo root.
8. Tests under `Server.Tests/Features/<Name>/…` mirroring the source paths.

### Add a frontend feature

1. Create `features/<name>/` with only the sub-folders needed (see layout above).
2. Client endpoints → `features/<name>/api/<Name>Api.ts` via `BaseApi.injectEndpoints`. Server fetchers → `features/<name>/api/server/`.
3. Route → `app/(site)/<route>/page.tsx` (or `app/creator/…`) that imports the page component from the feature.
4. Export the feature's public API from `features/<name>/index.ts`.
5. New constants → `appConfig` in `config/env.client.ts` (or `serverConfig` in `config/env.server.ts`), and add the env var to `id-creator/.env.example`.
6. Co-located tests.

### Update / move / rename

1. Move the file or folder and its tests together (frontend co-located test, backend mirrored `Server.Tests/` path).
2. Fix every reference: grep for the old path / namespace. Backend: update `namespace` and `using`s. Frontend: update alias imports and `index.ts` barrels.
3. Update `Program.cs` registrations if a type was renamed.
4. Update this file.

### Delete

1. Grep for references first; do not delete anything still used.
2. Remove: DI registrations in `Program.cs`, `DbSet` in `ServerDbContext`, `index.ts` exports, `app/` routes, tests, unused `ApiErrors` / `errorCodes.ts` entries, unused env vars.
3. Removed entity or column → add a migration (`dotnet ef migrations add Remove<Name>`).
4. Update this file.
