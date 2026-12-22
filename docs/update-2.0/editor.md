# 2.0 editor

Design for the editor with pages. Agreed with the owner on 2026-12-22. Nothing here is built yet; `UPDATE.md` tracks progress.

Related: [data-model.md](data-model.md), [sharing-and-posts.md](sharing-and-posts.md).

## Mockups

The full board is `ExampleImages/` on the owner's machine (not in git). These crops are enough to build from.

| Image | What it shows |
|---|---|
| ![](images/editor-general.webp) | General & Stats tab: sinner icon, color, splash art, rarity, title, name. Page tabs at the bottom |
| ![](images/editor-general-splash-art.webp) | The same with splash art beside the card |
| ![](images/editor-skills.webp) | Skills tab: add button, search, skills grouped by type, each with a show/hide eye and delete |
| ![](images/editor-add-skill.webp) | Add menu: offense skill, defense skill, passive, custom effect, mental effect |
| ![](images/editor-skill-panel.webp) | Right panel for the selected skill: page visibility, change type, affinity and damage type, frame, stats |
| ![](images/editor-skill-menu.webp) | Skill menu: delete, move up, move down, move to |
| ![](images/editor-page-config.webp) | Page Config tab: card size, layout, hide stats, hide splash art |
| ![](images/card-horizontal.webp) | Horizontal card |
| ![](images/card-vertical.webp) | Vertical card, short skills with icon, coins and title |
| ![](images/card-skill-page.webp) | A second page of the same ID with the full skill text over the splash art |

## Layout

- Top toolbar: menu, card title, Share, Download, System / Save. Below it: show or hide the left and right panels, zoom.
- Left panel with three tabs: General & Stats, Skills, Page Config.
- Right panel: the selected skill. It opens when a skill is picked in the Skills tab or clicked on the card.
- Page tabs along the bottom: add a page, switch pages, and per page a menu to rename, move and delete. Drag a tab to reorder pages.
- The card preview in the middle shows the open page.

## Pages

- Skills come from the shared pool of the ID or EGO. Each page stores, per skill, its position, whether it is hidden and whether it is shortened.
- A new skill shows on the current page and starts hidden on the others.
- A new page copies the settings of the current page and starts with every skill visible, in the order of the current page. After that the pages change separately.
- Page visibility in the right panel lists the pages a skill is seen on, and toggles it for the open page.
- "Move to" in the skill menu moves the skill on the open page. Drag and drop on the card or in the skill grid does the same. Every drag has a keyboard alternative (move up, move down, move to).
- Deleting a skill removes it from the pool and every page, after a confirmation that names the pages using it.
- At most 6 pages (`PageRules.MaxPages`, see [data-model.md](data-model.md)).

## Page Config

Edits only the open page:

- Layout: horizontal or vertical.
- Width and height sliders, within `PageRules`.
- Splash art: beside the card content, as the background, or hidden. One choice, so it cannot be both background and hidden.
- Splash art position and zoom per page, because a background usually needs a different crop.
- ID: hide the stat bar. EGO: hide sin cost, hide sin resistances.
- "Shorten all skills on this page" and "Show all skills in full".

The splash art image itself is shared by every page and set in General & Stats.

## Shortened skills

A display option per skill per page. The text is never deleted, and it works in both layouts.

- Offense and defense skills: image, title, sin affinity, coins with their coin type (normal, unbreakable, excision, custom coin effect).
- Passives: title and label.
- Custom effects: icon and name.
- Mental effects: name.

The card in [card-vertical.webp](images/card-vertical.webp) shows short skills; [card-skill-page.webp](images/card-skill-page.webp) shows the same skills in full on a second page.

## Preview page

A page option. A preview page shows the stats and only the active skills and passives:

- Offense and defense skills as tiles: label, image with its frame, coins, title.
- Passives: title and label.
- Vertical layout: the tiles and the passives each take half the width, side by side, as in [card-vertical.webp](images/card-vertical.webp). The passives fill their half.
- Horizontal layout: the tiles sit above the passives.

## Skill search

- The search box in the Skills tab filters by `Name` across every skill type.
- It runs in the browser on the open card, with no server request.
- It also finds skills that are hidden on the open page.

## Saving

- A save uploads one preview image per page. Pages that are not on screen are rendered off screen one at a time, and a page whose content did not change since its last upload is skipped.
- Download offers "this page" and "all pages".
- Local saves, card files and cloud saves all hold every page.

## Not in the mockups

The spec adds these, so prototype them first:

- Shortening and "Shorten all".
- Splash art as background.
- EGO page options.
- Mobile: the side panels become drawers, and the page tabs scroll.
- Deleting and renaming pages.

## Prototypes

As `docs/prototype-feature.md` asks, each UI phase starts with at least two prototypes as artifacts, built from the existing code or with other libraries, plus the planned frontend and backend changes:

- Phase 2: the editor layout with panels and page tabs.
- Phase 3: shortened skills in both layouts, and splash art as background.

## Existing code to reuse

- Skill menu items: `components/skillActionsMenu/SkillActionsMenu.tsx`, `hooks/useSkillActions.ts`.
- Drag and drop: react-dnd with `DndItemType` in `constants.ts`, `DragAndDroppableSkillPreviewLayer.tsx`.
- Layouts: `components/card/previewBodies/`.
- Coins and coin types: `sections/activeSkillSection/CoinRow.tsx`, `utils/card/getCoinEffect.ts`.
- Card size inputs: `inputStatPage/cardStylingSection/`.

## Tests

Follow `docs/testing.md`.

- Adding a skill shows it on the open page and hides it on the others.
- Adding a page copies settings and order from the open page, with every skill visible.
- Changing a page setting does not change another page.
- Moving, hiding and shortening a skill only affect the open page; editing its content affects every page.
- Deleting a skill removes it from every page.
- "Shorten all" and "Show all in full" only affect the open page.
- Skill search matches names of every type and finds hidden skills.
- Page limit: the add page button is disabled at 6.
- Saving skips preview uploads for unchanged pages.
