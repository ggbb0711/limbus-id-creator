# 2.0 data model

Design for saves with several pages. Agreed with the owner on 2026-12-22. Nothing here is built yet; `UPDATE.md` tracks progress.

Related: [editor.md](editor.md), [sharing-and-posts.md](sharing-and-posts.md).

## Goals

- One ID or EGO holds a shared pool of skills. Each page pulls from that pool and only stores where each skill sits, whether it is hidden and whether it is shortened.
- Display options (layout, size, splash art, hidden stats) belong to a page, never to the whole ID or EGO.
- IDs and EGOs use the same tables. What only one of them has is stored as JSON.
- Adding a field to a skill type or to the ID/EGO stats needs a class change, not a database migration.

## Structure

```
Save          name, owner, type, save time
└─ SaveCard   title, name, sinner color, splash art, sinner icon, Stats (JSON)
   ├─ Skill       shared pool: type, name, image, Data (JSON)
   └─ SavePage    name, position, preview image, display settings
      └─ PageSkill    position, hidden, shortened (one row per skill per page)
```

- `Save`: metadata only. Merges `SavedIDInfo` and `SavedEGOInfo`.
- `SaveCard`: one per save. Replaces `SavedId` and `SavedEgo`. Normal columns for what both types have. `Stats` holds what only one type has:
  - Identity: HP, min and max speed, stagger resist, defense level, slash/pierce/blunt resistances, rarity, traits.
  - EGO: sanity cost, EGO level, sin costs, sin resistances.
  - The server picks the stats class from `Save.Type` and validates it, because the database cannot check fields inside JSON. The type cannot change after creation.
- `Skill`: one table for offense skills, defense skills, passives, custom effects and mental effects. `Name` is a column so the editor can search skills of every type. Everything else specific to the type is in `Data`.
- `SavePage`: the display settings of one page. They never affect other pages.
- `PageSkill`: no skill content, so editing a skill updates every page. Hiding a skill keeps its position. Deleting a skill from the pool removes it from every page.
- One save controller (`SaveController`, routes under `API/Save/{type}`), service and repository replace the separate ID and EGO ones (`SaveIDInfoController`, `SaveEGOInfoController`).

## Old objects

Navigation properties are left out. `[string]` marks fixed values that are stored as free text today.

```csharp
SavedIDInfo   { Id, Name, SaveTime, ImageAttachId -> ImageObj, UserId -> User, SavedIdKey }
SavedEGOInfo  { Id, Name, SaveTime, ImageAttachId -> ImageObj, UserId -> User, SavedEgoKey }

SavedId       { Id -> SavedIDInfo, Title, Name, SplashArtId -> ImageObj, SplashArtScale,
                SplashArtTranslationX, SplashArtTranslationY, HP, MinSpeed, MaxSpeed, StaggerResist,
                DefenseLevel, CardLayout, CardWidth, CardHeight, SinnerColor, SinnerIconId -> ImageObj,
                SlashResistant, PierceResistant, BluntResistant, Rarity [string, image path],
                Traits (list of JSON strings), SavedSkillId }
SavedEgo      { Id -> SavedEGOInfo, Title, Name, SanityCost, SplashArtId -> ImageObj, SplashArtScale,
                SplashArtTranslationX, SplashArtTranslationY, SinResistant<Sin> x7, SinCost<Sin> x7,
                CardLayout, CardWidth, CardHeight, SinnerColor, SinnerIconId -> ImageObj,
                EgoLevel [string], SavedSkillId }

SavedSkill    { Id, link to SavedId, link to SavedEgo }
OffenseSkill  { Id, SavedSkillId, Index, Type, Name, SkillLabel, SkillEffect, SkillLevel, SkillAmt,
                AtkWeight, BasePower, CoinNo, CoinPow, ImageAttachId -> ImageObj,
                DamageType [string], SkillAffinity [string], SkillFrame [string] }
DefenseSkill  { same as OffenseSkill, plus DefenseType [string], ShowDefenseIcon }
PassiveSkill  { Id, SavedSkillId, Index, Type, Name, SkillLabel, SkillEffect, Affinity [string],
                Req [string], ReqNo, ReqOwn<Sin> x7, ReqRes<Sin> x7 }
MentalEffect  { Id, SavedSkillId, Index, Type, Effect }
CustomEffect  { Id, SavedSkillId, Index, Type, Name, Effect, EffectColor, IsCoinType,
                ImageAttachId -> ImageObj }
```

## New objects

```csharp
enum SaveType           { Identity, Ego }
enum CardLayout         { Horizontal, Vertical }
enum SplashArtMode      { Beside, Background, Hidden }
enum SkillType          { OffenseSkill, DefenseSkill, PassiveSkill, CustomEffect, MentalEffect }
enum SinAffinity        { None, Wrath, Lust, Sloth, Gluttony, Gloom, Pride, Envy }
enum DamageType         { Slash, Pierce, Blunt }
enum DefenseType        { Block, Dodge, Counter, ClashableCounter, ClashableGuard }
enum SkillFrame         { One, Two, Three }
enum PassiveRequirement { Own, Res, None }
enum Rarity             { One, Two, Three }
enum EgoLevel           { ZAYIN, TETH, HE, WAW, ALEPH, UNDEFINED }

static class PageRules
{
    const int MinWidth = 900,  MaxWidth = 3200,  DefaultWidth = 1440;
    const int MinHeight = 700, MaxHeight = 3000, DefaultHeight = 1000;
    const double MinSplashScale = 0.05, MaxSplashScale = 3, DefaultSplashScale = 1;
    const int MaxPages = 6;
}

static class SaveRules
{
    const int MaxSkills = 40;                  // today only the frontend checks this
    const int MaxEffectLength = 20_000;        // stored HTML per skill, after embedded images are moved out
    const int MaxSkillNameLength = 200;
    const int MaxSavesPerUser = 50;            // no limit today
    const int MaxRequestBytes = 3_000_000;     // save endpoints only, 30,000,000 by default today
}

[Index(UserId, Type, SaveTime)]                // "my saves" list, newest first
class Save
{
    Guid Id;                 // PK
    Guid UserId;             // FK User
    SaveType Type;
    string Name;
    DateTime SaveTime;
}

[Index(SplashArtId)] [Index(SinnerIconId)]     // image cleanup
class SaveCard
{
    Guid SaveId;             // PK and FK Save, cascade delete
    string Title;
    string Name;
    string SinnerColor;
    Guid? SplashArtId;       // FK ImageObj
    Guid? SinnerIconId;      // FK ImageObj
    string Stats;            // jsonb: IdentityStats or EgoStats
}

[Index(ImageId)]                               // image cleanup
class Skill
{
    Guid SaveId;             // PK part 1, FK SaveCard, cascade delete
    Guid Id;                 // PK part 2, the current inputId
    SkillType Type;
    string Name;             // every type, shown as the skill title
    Guid? ImageId;           // FK ImageObj
    string Data;             // jsonb: one of the skill data classes below
}

[Index(PreviewId)]                             // image cleanup
class SavePage
{
    Guid SaveId;             // PK part 1, FK SaveCard, cascade delete
    Guid Id;                 // PK part 2
    string Name;
    int Position;
    Guid? PreviewId;         // FK ImageObj, replaces ImageAttachId
    CardLayout Layout;
    int Width;
    int Height;
    SplashArtMode SplashArtMode;
    double SplashArtScale;
    double SplashArtX;
    double SplashArtY;
    bool HideStats;          // ID stat bar
    bool HideSinCost;        // EGO
    bool HideSinResistance;  // EGO
    bool IsPreview;          // preview page: skill tiles and passives only
}

[Index(SaveId, SkillId)]                       // removing a deleted skill from every page
class PageSkill
{
    Guid SaveId;             // PK part 1, shared by both FKs, so page and skill belong to the same card
    Guid PageId;             // PK part 2, FK SavePage (SaveId, PageId), cascade delete
    Guid SkillId;            // PK part 3, FK Skill (SaveId, SkillId), cascade delete
    int Position;
    bool IsHidden;
    bool IsShortened;
}

// Stored as JSON, not tables
record SinValues(double Wrath, double Lust, double Sloth, double Gluttony, double Gloom, double Pride, double Envy);
record Trait(string Value, bool Crossed);

class IdentityStats { double HP, MinSpeed, MaxSpeed, DefenseLevel; string StaggerResist;
                      double SlashResistant, PierceResistant, BluntResistant; Rarity Rarity; List<Trait> Traits; }
class EgoStats      { double SanityCost; EgoLevel EgoLevel; SinValues SinCost, SinResistant; }

abstract class ActiveSkillData { string SkillLabel, SkillEffect; SinAffinity SkillAffinity;
                                 DamageType DamageType; SkillFrame SkillFrame;
                                 int SkillLevel, SkillAmt, AtkWeight, BasePower, CoinNo, CoinPow; }
class OffenseSkillData : ActiveSkillData { }
class DefenseSkillData : ActiveSkillData { DefenseType DefenseType; bool ShowDefenseIcon; }
class PassiveSkillData { string SkillLabel, SkillEffect; SinAffinity Affinity;
                         PassiveRequirement Req; int ReqNo; SinValues ReqOwn, ReqRes; }
class CustomEffectData { string Effect, EffectColor; bool IsCoinType; }
class MentalEffectData { string Effect; }
```

## Rules

### Keys

- `SaveId` is part of the keys of `Skill`, `SavePage` and `PageSkill` because skill ids are only unique within one save. "Save as new" and importing a card file copy a card with its skill ids.
- `PageSkill` uses one `SaveId` for both foreign keys, so the database itself stops a page from showing a skill of another save. The frontend never sends `SaveId` for a page skill; it sends skill id, position, hidden and shortened inside each page.
- Skill ids do not change in the migration, because skill text refers to custom effects by id (`ce:<inputId>`).

### Fixed values

- Every predefined value is an enum on the server and a matching constant list in the frontend `constants.ts`, never a free string. Limits are named constants used by validation and column defaults.
- Enums are stored as text, in columns and in JSON (`"Wrath"`, not `1`), so the data is readable and reordering an enum cannot corrupt it.
- Names, labels, effect text, stagger text, traits and colors stay strings, because users type or pick them freely.
- `Rarity` and `SkillFrame` replace an image path and `"1"`/`"2"`/`"3"`. The frontend works out the image from the enum.
- Always "type", never "kind" (`docs/coding-standard.md`). `PostCard.Kind` becomes `PostCard.Type` using `SaveType`, and `PostCardKind` is removed. The frontend names follow in the same phase: `PostCardKind`, `PostSaveKind`, `editor.kind`, `KindEditor.tsx`. The API field changes from `kind` to `type`, so the frontend and backend must be deployed together.

### Names

- `Name` is one column for every skill type, shown as the title on the card. `SkillLabel` ("SKILL 1", "DEFENSE", "PASSIVE") is the faded label and stays in the JSON.
- Mental effects get an editable name. New and migrated ones start as "Sanity Effects", the title fixed in `MentalSinnerEffect.tsx` today, so old cards look the same. The "SANITY" label stays fixed.

### Images

- Images stay real foreign keys to `ImageObj`, not JSON. `ImageObjRepository.Unreferenced` must list every new image column, or the cleanup job deletes files still in use.
- Old image slots that point to an empty `SourceUrl` become `null`.

### JSON

- JSON is used for data the site always loads and saves whole and never searches. Anything linked, sorted, filtered or updated on its own is a normal column.
- Compare JSON as typed objects, not as text, when checking what changed on save. Postgres reorders `jsonb` keys, so a text comparison would rewrite every skill on every save.
- No index on JSON columns. Add one only when a feature searches inside them, or move that field to a column.
- Built-in status effects stay in the scraped JSON files in the frontend. Only custom effects are stored, as skills.

### Indexes

- Loading a save needs no extra index, because the keys of `Skill`, `SavePage` and `PageSkill` start with `SaveId`.
- `Position` has no index and is not unique: a save has few pages and skills, and a unique position would break while two items swap.
- Post tables (`Post`, `PostCard`, `PostSlide`) and their indexes are in [sharing-and-posts.md](sharing-and-posts.md).

### Entity standards

- Every table except `PageSkill` and `PostCardImage` has `CreatedAt` and `UpdatedAt` from `TimestampedEntity`, set by `TimestampInterceptor`. `SaveTime` stays separate: it only moves when the content is saved, so a rename does not cause a false save conflict.
- All times are UTC in `timestamp with time zone` columns.
- Table names are plural: `Posts`, `PostCards`, `PostViews`, `Comments`, `Sessions`, `Tags`.
- Renamed columns: `Post.Created` to `CreatedAt`, `Post.Updated` to `EditedAt`, `Comment.Created` to `CreatedAt`, `Session.Created` to `CreatedAt`, `Session.Expired` to `ExpiresAt`. API field names do not change.
- `PostView.UserId` is null for anonymous views instead of an empty id, with foreign keys to `Posts` (cascade) and `Users` (set null).

## Size limits

### What a save can reach

Today, with every slot filled at the server maximum:

- Images: 40 skill images at 512 KB, splash art at 2 MB, icon at 512 KB and preview at 512 KB, about 24 MB. The server limits are in `ImageUploadRules.MaxBytes`.
- Text: no limit except the default request limit of 30,000,000 bytes, so up to 30 MB of JSON.
- Each post that uses the save stores its JSON again in the `PostCard` snapshot, up to 8 saves per post.

With the new limits, a completely filled save (40 skills, 20,000 characters each, 6 pages) is about 28 MB: 26.7 MB of images at the server maximum and 0.9 MB of JSON, or up to 2.5 MB in Korean, Japanese or Chinese (3 bytes per character). The page settings and skill positions of 6 pages add about 0.03 MB.

Through the normal editor the images are smaller, because the frontend limits the picked file (`appConfig.limits.upload`: ID splash art 4 MB, EGO splash art 1.2 MB, other images 100 KB or 80 KB) and compresses splash art to about 1 MB when picked. Expect about 6 MB of images for 1 page and 8.3 MB for 6 pages. A converted image can still grow up to the server maximum.

Measured in a throwaway Postgres 18 container with generated text, 40 skills:

```
text per skill        request    stored skill data
2,868 characters      0.18 MB    0.07 MB
10,000                0.47 MB    0.20 MB
20,000                0.89 MB    0.37 MB
20,000, Korean        1.33 MB    0.87 MB
100,000               4.18 MB    1.76 MB
about 740,000         30.5 MB    12.9 MB   (the current request limit)
```

### Live data (2026-12-21)

Read-only queries on production. Effect text sizes come from random samples, so a few saves may be larger.

- 16,559 users, 9,727 with saves. 63,776 ID saves and 7,650 EGO saves.
- Saves per user with saves: 7.3 on average, half have 3 or fewer, 99% have 71 or fewer. The most is 499 (442 IDs, 132 EGOs).
- 192 users have more than 50 saves.
- Effect text per save (sample of 1,500): IDs average 58 KB, median 9.6 KB, largest 4.0 MB, 11.4 skills on average. EGOs average 20.5 KB, median 4.3 KB, 4.5 skills on average. Some IDs use all 40 skills.
- About 7% of sampled offense skills contain images embedded in the text as `data:` URLs, and those make up about 79% of the text.
- Without embedded images, in samples of about 4,000 skills per type: offense skills reach 17,362 characters, passives 14,687, custom effects 8,989, defense skills 5,817. One mental effect has 97,681 characters, almost all formatting code around at most 2,279 visible characters. Of 18,956 sampled skills, that one is the only one over 20,000. The most visible text in one skill was 2,700 characters.
- The database is 21 GB. The skill tables use about 17 GB on disk, but only about 4 GB looks live (Postgres row statistics). Dropping the old tables after the migration frees the rest.

### Decisions

- 50 saves per user. Users already over 50 keep and can edit every save, but cannot create new ones until they are under 50.
- 20,000 characters of stored HTML per skill, counting formatting. 10,000 would be too tight: 21 sampled skills are over it.
- 6 pages per save. A full card uploads 40 skill images + splash art + icon + 6 previews = 48 images, under `ImageUploadRules.MaxItemsPerRequest` (50). Raise `MaxUnclaimedPerUser` from 50 to 100, so one failed upload does not block the next save.
- 3 MB request limit on the save endpoints, so a full card in Korean, Japanese or Chinese still fits.
- The server rejects `data:` images in effect text, but only after the migration has moved the existing ones to S3.
- Before enforcing any limit, run a full check of production for saves over it. They must still open, and only have to be shortened when saved again.

## Migration

1. Add the new tables next to the old ones.
2. Copy every save. Each old save becomes one page with its current layout, size and splash art position, so it looks the same.
3. Map free-text values to enums. Unknown values get the default and are logged.
4. Move `data:` images in effect text to S3 and replace them with links. Check custom keywords first: they are saved as inline HTML and are the likely source of these images, so they need the same upload step.
5. Compare row counts and a sample of saves between old and new tables.
6. Switch reads and writes to the new tables.
7. Drop the old tables one release later.

- Local saves (IndexedDB), exported card files and old post snapshots upgrade in the browser through `utils/save/migrateCardInfo.ts`.
- Before the switch, measure load time, save time and table size of old and new tables with the same generated data.
- Use `MigrationRehearsalConnection` to rehearse the migration. Never test it on the live database.

### What the first migration does

`Migrations/*_SaveTables.cs` covers steps 1 to 3 and part of step 5 in SQL:

- An EGO save whose id is already used by an ID save gets a new id, and the post cards that point at it follow.
- A skill id used twice in one save gets a new id. A custom effect keeps its id, since effect text refers to it.
- Empty image slots become null.
- The migration stops if any count of old and new rows differs, and logs the copied counts and the values that fell back to a default as warnings.
- `PostCard.Kind` becomes the text column `PostCard.Type`.
- `CustomEffect.IsCoinType` exists in the database but no migration file creates it, so the copy reads it as optional.
- The old tables stay as a backup, but no entity maps them. Their foreign keys to `ImageObjs` are dropped, so image cleanup only looks at the new tables. A later raw SQL migration drops the old tables.
- Going down removes the new tables and restores those foreign keys as `NOT VALID`, since some images may be gone by then. Remapped EGO post cards stay on their new ids.

`Migrations/*_RepairKeys.cs` runs before both. Production has drifted from the migration files: `Users`, `Session`, `Tag` and `PostView` have no primary key, the post, comment, session and tag foreign keys and their indexes are missing, and some rows are exact duplicates. It removes exact duplicate rows, adds each missing key and index only when it is absent, and drops the untracked `IX_PostView_PostId` and `IX_Session_Id`. On a database that matches the migrations it changes nothing. The old save tables keep their missing keys, since they are only read and then dropped.

On a production copy `RepairKeys` took 149 seconds. `SaveTables` ran 99 minutes before the connection was reset, so its copy must be batched before the production run.

`Migrations/*_EntityStandards.cs` runs after it:

- Renames the tables, columns, keys and indexes in place, without copying data.
- Converts every time column to `timestamp with time zone`, reading old values as UTC. The live server and API host both use UTC, and with the session time zone at UTC Postgres changes the type without rewriting the table.
- Fills the new `CreatedAt` and `UpdatedAt` columns: from the row's own time where it has one, from the post for tags, cards, images and views, and from `SaveTime` for the save tables (done in `SaveTables` itself, so the 9 GB skill data is not rewritten twice).
- Clears empty and unknown `PostView.UserId` values, deletes views of missing posts, then adds the foreign keys and the `PostId` index.
- Drops the duplicate `IX_Users_Id` and adds `IX_Sessions_ExpiresAt`.
- Down reverses all of it, except the cleaned view rows.

The API keeps its old request and response shape until phase 2: each save reads and writes its first page. Step 4, the 3 MB request limit, the page limit and splash scale range in `PageRules`, and the page editing in `migrateCardInfo.ts` come later, and their constants are added with them.

## Tests for this phase

Follow `docs/testing.md`.

- Backend: migration of an ID and an EGO save, including unknown enum values, empty image slots and embedded images; stats validation per save type; skill data validation per skill type; every limit in `SaveRules` and `PageRules` at and over the boundary; a save over a limit still loads; image cleanup keeps images used by `SaveCard`, `Skill` and `SavePage`; `PageSkill` cannot link a skill of another save; deleting a skill removes it from every page.
- Frontend: `migrateCardInfo` turns a version 4 card into one page with the same layout, size and splash position; the mental effect default name; enum constants match what the server accepts.

## Sources

- [PostgreSQL limits](https://www.postgresql.org/docs/18/limits.html): 1 GB per field.
- [PostgreSQL TOAST](https://www.postgresql.org/docs/18/storage-toast.html): rows over about 2 kB are compressed or moved out of line.
- [Kestrel MaxRequestBodySize](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.server.kestrel.core.kestrelserverlimits.maxrequestbodysize?view=aspnetcore-8.0): 30,000,000 bytes by default.
- [Amazon S3 pricing](https://aws.amazon.com/s3/pricing/): $0.023 per GB-month for Standard in us-east-1.
- [Koyeb databases](https://www.koyeb.com/docs/databases): free instance stores at most 1 GB, paid storage $0.50 per GB-month.
- Code: `ImageUploadRules.cs`, `config/imageUpload.ts`, `config/env.client.ts`, `id-creator/.env.production`.
