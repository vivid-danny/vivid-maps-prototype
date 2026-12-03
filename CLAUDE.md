# Seating Map Prototype Notes

Repo-specific contributor notes for the current MapLibre-based prototype.

## Commands

```bash
npm install
npm run dev
npm run build
npm run test
npm run typecheck
```

There is no dedicated lint script in `package.json`. Visual verification is still important for map changes.

Run `npm install` after every merge or branch switch. This worktree's `node_modules` goes
stale silently, and the failure is misleading: a missing dep surfaces as
`[vite] Rollup failed to resolve import "motion/react"` from a source file, which reads
like a bad import rather than an uninstalled package.

## Current Stack

- React 19 (`react`/`react-dom` pinned exactly; `@types/react` is on 19.x)
- TypeScript with `tsconfig.json`
- Vite 6
- Tailwind CSS 4
- MapLibre GL JS 5
- `motion` (Framer Motion's successor) — `ListingsPanel`, `FilterChips`, `DecisionPanel`, `DecisionChips`
- `@tanstack/react-virtual` — listings virtualization
- Vitest

## Architecture Notes

- Which prototype is live comes from the pathname, resolved in `src/app/routes.ts`:
  `/` and `/model-a` are comparison model A, `/model-b` is the decision tree, `/model-c` and
  `/model-d` are two different compare tables, `/off` has no comparison affordances, and
  `/zones` is the zone-inventory prototype. Unrecognized paths fall through to model A.
  `?prototype=zones` still works as an alias.
- The active comparison model deliberately does **not** live in `SeatMapConfig` and never
  touches localStorage — a stored value that disagreed with the URL is the bug `?theme=`
  already has. `App.tsx` holds it as state seeded from the pathname, pushes history when
  the prototype panel's toggle changes it, and listens for `popstate`.
- Model B's decision predicates are applied inside `useSeatMapPrototypeViewState` alongside
  the quantity filter, so the venue map filters in step with the list. Sections with no
  surviving listing paint as unavailable, exactly as the quantity filter makes them.
- While a model-B question is active, `ListingsPanel` takes its order from an upstream
  `rankIndex` and the sort control reads "Best Match" and is locked.
- Price, Tickets, Perks and Zones are all real filters in the shared filter row, available
  under **every** comparison model — A, B and off. They are applied in
  `useSeatMapPrototypeViewState` through `matchesListingFilters` (`behavior/rules.ts`)
  alongside quantity, so one definition of "available to this buyer" drives the list, the
  pins, the seat assignments and the section paint. **Perks are AND** — two checked means a
  listing with both — and **zones are OR**, because a section belongs to exactly one zone.
  An empty set constrains nothing. Options come from the *unfiltered* `model.listings`, so
  a menu never shrinks as the buyer narrows.
- The Price dropdown holds two **radio** groups: a price band (`maxPrice`, cents,
  **exclusive** — "Under $100" excludes $100.00) and a deal-score floor (`minDealScore`,
  **inclusive** — "10.0 only" keeps exactly 10.0). Each group offers an explicit "Any"
  rather than asking the buyer to un-pick their way back to no filter. The ladder runs
  6.0 / 7.0 / 8.0 / 9.0 / 10.0, and each row's description names the word
  `DealScorePill` prints at that floor, so the menu and the cards agree.
- Control shape carries the rule: `CheckboxRow` for multi-select (perks, zones) and
  `RadioRow` for one-of (price, deal score). Both are one `ChoiceRow` underneath, so the
  row layout stays identical across the dropdowns and the mobile sheet.
- On desktop every chip is a `FilterDropdown`; the only native `<select>` left is the mobile
  quantity chip, and the only `StaticChip` left is the read-only quantity fallback for
  callers that pass no `onQuantityFilterChange`.
- Chips never shorten a label. They keep their intrinsic width, share only the row's
  surplus, and the desktop row scrolls behind edge arrows (`ScrollRow`) once they stop
  fitting. An arrow shows only while its direction can move; mobile scrolls by touch and
  gets none.
- Every chip reads the same way — its own name plus how many of *its* options are on
  ("Zones (1)", "Price (2)"), never the selected option's name. The one exception is
  quantity, which always holds a value and so shows it ("2 Tickets"), teal only away from
  the default.
- Zone id, buyer-facing label and color all come from `model/zones.ts`. `SectionConfig.zone`
  holds a zone id and `getZoneColor` reads the same table, which is why `paintExpressions.ts`
  and `SeatMapRoot`'s `zoneColorBySectionId` needed no change. The three zones are
  `lower-box` (sections 1–98), `club-reserved` (200–299) and `upper-out-infield` (300–400);
  996, 998 and 1000 are structural polygons and resolve to no zone.
- Because a Best Match answer is itself a set of filters, changing a perk or zone **dismisses
  and resets the active model-B question** (via `useDecisionTree`'s `reset`) and releases the
  sort lock, while keeping the perk and zone selection. The wrapping happens on the callbacks
  in `SeatMapRoot`, not in an effect watching filter state — that is what makes "changing a
  filter resets, opening a menu doesn't" true.
- New perks are derived from `hashString(listingId)`, not from the seeded `rng`.
  `createListingFromGroup` runs in a loop on a shared generator, so an extra draw anywhere
  in it shifts the next listing's price; a pinned price/dealScore test guards this.
- A recommended listing is marked by a small badge over the card's seat view — "Best Match"
  for rank 0, "Good Match" below it — and nothing else. The per-listing reason copy
  (`DecisionQuestion.reason` and `recommendationReason`) is **deliberately unrendered**:
  it is kept and tested so the writing survives the badge treatment. Do not document it as
  something the card shows, and do not delete it as dead code — see
  [DECISION_REASONS.md](./DECISION_REASONS.md), which also has the steps to bring it back.
- The main map implementation lives in [src/app/components/MapLibreVenue.tsx](./src/app/components/MapLibreVenue.tsx).
- Map rendering is MapLibre layer-driven, not SVG DOM-driven.
- Pins are MapLibre `Marker` overlays with React content.
- Section unavailable state still uses `feature-state`.
- Row and seat unavailable state is property-driven in the decorated detail GeoJSON.

For availability-specific constraints, see [DETAIL_AVAILABILITY.md](./DETAIL_AVAILABILITY.md).
For model B's kept-but-unrendered reason copy, see [DECISION_REASONS.md](./DECISION_REASONS.md).

## File Map

```text
src/app/routes.ts
src/app/components/MapLibreVenue.tsx
src/app/seatMap/components/SeatMapRoot.tsx
src/app/seatMap/decisionTree/
src/app/seatMap/compareTable/
src/app/seatMap/modelD/
src/app/seatMap/maplibre/
src/app/seatMap/state/
src/app/seatMap/mock/
```

Model B (`src/app/seatMap/decisionTree/`):

- `tree.ts` — the questions and their follow-ups, covered by `tree.test.ts`. **Placeholder
  content**: which `Listing` fields each question keys off is provisional and expected to
  change. There is deliberately no free-text entry — the buyer only ever picks from the
  offered questions. A follow-up's `filter` is a pure per-listing predicate, so anything
  about the *section around* a listing has to arrive as a field on the listing —
  `sectionInventory` exists for exactly that.
- `tree.test.ts` runs every shipped follow-up against the real generated model and fails any
  that leaves fewer than 20 listings standing (10 with 2+ seats, the default quantity
  filter). A chip a buyer can pick and get a blank map from is the failure mode it guards.
- `ranking.ts` — pure filter-stack and ranking helpers, covered by `ranking.test.ts`.
  `recommendationReason` has no caller by design; see [DECISION_REASONS.md](./DECISION_REASONS.md).
- `useDecisionTree.ts` — selection and the loading beats.
- `DecisionPanel.tsx` (desktop) / `DecisionSheet.tsx` (mobile) / `DecisionChips.tsx` (shared).

Model C (`src/app/seatMap/compareTable/`):

- `ComparisonTable.tsx` — the spec table: pinned attribute column, one scrolling column per saved
  listing; `layoutMode` narrows the columns so two show on a phone. Rows come from `rows.ts`
  (`COMPARE_ROWS`, `compareCell`); `arrivesBy.ts` and `VenueMiniPlan.tsx` feed cells. The table's
  first attribute row sits flush against the shell's sticky header — there is no spacer row.
  **There is no Recommended badge.** It was removed, so `recommended.ts` and
  `recommended.test.ts` are kept but have no caller — model C ranks nothing, and the table is
  purely a side-by-side read. Do not document a badge, and do not re-add one without asking.
- `CompareShell.tsx` — the modal (desktop) / sheet (mobile) frame, phase advanced on `animationend`.
- `DetailSheet.tsx` (+ `DetailSheetHeader.tsx`, `DetailStickyBar.tsx`) — the mobile detail sheet
  with peek and expanded stops.
- `SaveSnackbar.tsx` / `useSaveSnackbar.ts` — the save confirmation and its state.

Important MapLibre files:

- `createStyle.ts`
- `paintExpressions.ts`
- `useMapInteractions.ts`
- `useMapSelectionSync.ts`
- `useFeatureState.ts`
- `loadDecoratedDetailGeoJson.ts`

## Accuracy Notes

- Do not document row/seat unavailable state as `feature-state` driven.
- No chip in the filter row is decorative any more. Price is a real two-control dropdown,
  not a `StaticChip`, and all six `Perk` values land on listings. The mobile All Filters
  sheet's price section is live too — there is no "$28 – $1,350+" display left.
- There is no `tier-N-primary` zone slug and no `ZONE_TIER_COLORS`. Both were vestigial:
  `getZoneColor` stripped the `-primary|-secondary|-tertiary` suffix before looking anything
  up, so three sub-tiers always painted one color.
- The model-B `premium-perks` question counts **location** perks only — `front_of_section`,
  `aisle`, `vip`, `food_and_drink`. `super_seller` and `ada_accessible` are filterable but do
  not participate in that question's filter or ranking. ADA is a `Perk` so it can be filtered,
  not because it is an upgrade — do not offer it as a decision-tree perk follow-up.
- `Listing` carries three derived fields beyond `dealScore`, all computed without touching the
  seeded `rng` (a new draw in `createListingFromGroup` shifts every later listing's price):
  `viewScore` (0–10, `model/viewScore.ts` — zone ceiling × row depth, front-of-section nudge,
  obstruction penalty), `isObstructed` (hashed, ~8%) and `sectionInventory`
  (`low | medium | high`, `model/inventory.ts` — quartiles of the venue's own seats-remaining
  distribution, stamped after every section is built).
- `best-view` ranks on `viewScore`, **not** on `-rowNumber`. That is what keeps a deep lower-box
  listing ahead of a front-row upper-deck one.
- The fourth question reads "What's going to sell out?" — not "What is about to go".
- There is no deal-score follow-up at 10.0 and no view-score follow-up at 10.0: three listings
  in the venue reach a 10.0 deal score, and the quantity filter empties that set.
- Do not trust a single full-page headless screenshot diff of the map. The map container
  sits at a fractional offset (`top: 121.125px`), and Chrome's compositor rounds the WebGL
  layer's position inconsistently between runs — two captures of the *same* build can differ
  by ~5% of pixels, a uniform 1px vertical shift. Before calling any map diff a regression:
  run the same build twice in independent browser sessions to establish the noise floor, and
  prefer a clipped per-element capture (`Page.captureScreenshot` with `clip`) which is stable.
  Cross-check state numerically — `getBoundingClientRect`, `__map.getCenter()/getZoom()`,
  marker `style.transform` — rather than reasoning from pixels alone.
- Do not document row muting as `parentMuted` feature-state driven.
- The hover-intent hook defaults to `0ms` — effectively immediate — for map and listings-panel
  hover, not a 100ms or 200ms delay. It still accepts a per-caller `delayMs` override, but no
  current caller passes one.
- There are three comparison models, selected by URL path, plus an off state. Model A is the
  tray flow: listings are added from the ticket detail page's Compare chip and the tray
  reopens from the compare button in the filter row. Model B is the decision tree: a
  "Find my seats" chip opens a panel of plain-language questions that narrow and re-rank
  both the list and the map. Models C and D are two different compare tables (see below).
  Under model B and off, model A's Compare chip is hidden.
  Model C is the compare table: listings are saved from the detail (a Compare chip on the
  photo, a Save button in the mobile sticky bar), a snackbar offers Compare from the second
  save, and the table opens as a centered modal on desktop and a near-full-height sheet on
  mobile. C is wired into `SeatMapRoot` behind `isModelC`. Where it departs from A:
  `useComparison` reconciles against the *unfiltered* `model.listings`, so a saved column
  survives the buyer narrowing filters (A and B drop it), and opening a filtered-out saved
  listing from the table *pins* it so the detail can show it; the filter-row chip reads
  "Compare (n)"; the mobile detail is a draggable `DetailSheet` over the live map rather
  than a full-screen overlay, with a header row, a sticky Save/Checkout bar and a local
  quantity (`sheetQuantity`) that does not touch the list's quantity filter; and saving
  raises a snackbar. `detailPhase` is advanced by the sheet's `onAnimationComplete` on
  mobile only; desktop model C still uses the CSS `animationend` path like A and B. Saved
  listings still get model A's compared-pin treatment on the map. Models B and off render
  no compare chip.
  Do not document `compareEnabled` or `ComparisonRow` — those were removed.
- **Model D** (`/model-d`, `src/app/seatMap/modelD/`) is an
  alternative to model A, built to be tested beside it. Its venue map, filters, listing model
  and pins are model A's, unchanged — drift there would contaminate the comparison.
  What differs:
  - The Compare chip is **always in the filter row**, at zero too, and opens an empty state.
    `showsCompareChip` in `behavior/comparison.ts` holds that rule for all models. On mobile it
    sits second, right after All Filters — it opens something rather than narrowing something,
    so it keeps company with the other control that opens rather than trailing the filters.
  - Comparison is a **table** with a pinned left label column and horizontally scrolling
    listing columns: a centered modal on desktop (`CompareTableModal`), a 92dvh sheet on
    mobile (`CompareTableSheet`), both wrapping one `CompareTableSurface`. Columns keep
    their width and the table scrolls; a shortened cell would lose the comparison the table
    exists to make. Every column is built from `COMPARE_ROW_KEYS`, so a missing value is an
    em-dash, never a missing row — `rows.test.ts` guards that alignment.
  - `useComparison` takes a `closeWhenEmpty` flag, because its auto-close would otherwise
    shut model D's surface in the frame the chip opened it. Default `true` keeps model A's
    behaviour. The rule is `closesComparisonWhenEmpty`.
  - Mobile replaces the fixed map/list split with a **draggable drawer** resting at three
    detents — `full`, `default`, `cards` (`detents.ts`). The map takes the whole area under
    model D and the drawer floats over it, resizing once per settle rather than per frame.
  - **`drag` sits on the sheet, not on the handle**, with `dragListener={false}` and
    `useDragControls` so only the handle can *start* a gesture — a vertical gesture on the
    list still scrolls it. Putting `drag` on the handle translates the handle alone, tearing a
    transparent gap open onto the map above the list and leaving the sheet to catch up on
    release. `dragSnapToOrigin` clears the residual `y` each gesture; the detent is carried by
    `top`, and without the snap the sheet walks off its detents a few pixels at a time.
    `sheetTop.ts` derives the drawer's geometry — `HANDLE_HEIGHT` is sized for a thumb, since
    the handle is the only place a drag can begin.
  - **The mobile filter row sits above the map**, under the event header, not inside the
    drawer. Carried in the drawer it slid off the bottom of the screen at the `cards` detent,
    so collapsing the list to look at the map cost the buyer their filters. Every other model
    keeps its chips in the listings region, where they already never scroll away.
  - At the `cards` detent the drawer shows **no chrome at all** — no handle, no white panel —
    so the cards read as floating over the map rather than as a list peeking out of a sheet.
    Dragging back up starts from a vertical gesture on the carousel: `ListingsDrawer` claims
    the gesture only once it has moved 10px and is more vertical than horizontal, so a
    sideways swipe still belongs to the carousel.
  - **Model D's map and drawer share one positioned region, and that region starts below the
    filter row.** The drawer is `absolute` to it, so `sheetTop`'s `0px` means "just under the
    chips" rather than "the top of the page" — which is what used to let the `full` detent
    cover the chip row. Bounds alone will not catch that regression; check occlusion with
    `document.elementFromPoint`.
  - An **expanded rail card takes the full height of that region** (`EXPANDED_TOP = '0px'`).
    Everything but the bottom bar scrolls: the seat view and the header row live *inside* the
    scroll container, the Checkout/Compare bar is pinned outside it, and the close button is
    absolute to the card so it survives the scroll.
  - A rail card is `RailCard`, **not** `ListingCard`. The list row is an 80px band with the
    seat view in a 100px lane, built to stack; a card alone over the map follows the
    reference's compact-card pattern instead — seat view full width across the top, perk
    badges over its lower edge, then a two-column info row with the zone accent closing its
    left edge. `sheetTop.ts` carries the geometry (`RAIL_CARD_HEIGHT`, `RAIL_BOTTOM_GAP`);
    the carousel keeps real space beneath it rather than running to the screen edge. Each card
    carries its own close button — with no handle at this detent, that is the way back to the
    vertical list. It is a *sibling* of the card button, not a child: nesting buttons is
    invalid HTML and the inner one does not reliably fire.
  - **The mobile map container tracks the drawer.** Its height is the drawer's own
    `sheetTop`, so the venue stays centred in what the buyer can actually see instead of
    behind the sheet; `map.resize()` runs once on settle, which preserves the centre point.
  - At the `cards` detent the list becomes a horizontal snap rail (`CardRail`, virtualized).
    **Tapping a price pin drops to `cards`** with that card centered: `SeatMapRoot` wraps the
    map's `onSelect` (`handleMapSelect`) rather than watching selection in an effect, since an
    effect cannot tell a pin tap from a row tap. The mobile full-screen detail overlay is
    therefore gated on `drawer.detent !== 'cards'`, not on `viewMode` alone.
  - **A row tap in the vertical list still opens the full-screen `TicketDetail` page**, as in
    model A. So mobile model D has two detail treatments, one per route in: the full-screen
    page from the list, and `ExpandingCard` from the rail — same information via the same
    `TicketDetail*` components, different chrome. The card's Compare is an outline variant of
    Checkout in a sticky bottom bar; the page keeps the floating pink chip.
  - `railListings.ts` mirrors `ListingsPanel`'s own section/row filter and sort for the rail.
    If the panel's rule changes, change this with it.
  - `MAX_COMPARISON` stays 5, shared with model A. The Figma reference's 4 was another
    product's call.

## Adding A Venue

When adding a venue manifest, keep only the fields required by the prototype and remove internal or sensitive artifact references before committing.

Then add the new venue entry in:

- [src/app/seatMap/mock/mapRegistry.ts](./src/app/seatMap/mock/mapRegistry.ts)

## Documentation

- [README.md](./README.md): top-level project overview
- [PROJECT.md](./PROJECT.md): current product and architecture summary
- [INTERACTION.md](./INTERACTION.md): current interaction and visual-state behavior
- [DETAIL_AVAILABILITY.md](./DETAIL_AVAILABILITY.md): row/seat availability workflow
- [ZONE_INVENTORY.md](./ZONE_INVENTORY.md): zone-only listing tiers (the `/zones` prototype)
- [DECISION_REASONS.md](./DECISION_REASONS.md): model B's unrendered reason copy, and how to re-wire it
- [MIXED_INVENTORY.md](./MIXED_INVENTORY.md): rules for listings with incomplete seat mapping (renderer-agnostic)
- [VENUE_MAP_QA_TEST_CASES.md](./VENUE_MAP_QA_TEST_CASES.md): consolidated QA test plan by interaction area
- [PRODUCT.md](./PRODUCT.md): brand personality, users, emotional goals, anti-references
- [DESIGN.md](./DESIGN.md): colors, typography, spacing, component patterns

## Design Context

### Users
Ticket buyers on VividSeats — desktop and mobile. Browsing or making a final purchase decision for a live event. They know what event they want; the map helps them decide where to sit. Emotional state: anticipation. The interface should match that gravity.

### Brand Personality
Sharp, premium, decisive. Clean geometry, considered spacing, unambiguous interactive states. GT Walsheim as the voice of the brand.

### Aesthetic Direction
Light mode throughout. The Vivid pink (`#CE3197`/`#D63384`) is the single accent — restrained to map fills and CTAs. All panel chrome is white/gray and recedes. The map is the hero; UI panels serve it.

Anti-references: StubHub's flat utility gray, Ticketmaster's heavy dark mode, mobile game neon/gamification.

### Design Principles
1. **The map is the hero.** UI chrome recedes — panels, headers, and cards should never compete with venue geometry for attention.
2. **Color carries meaning, not decoration.** Pink = available/branded, purple = selected, navy = neutral context. Don't add color for visual interest; it already has a job.
3. **Decisive hierarchy.** Price, location, action — in that cognitive order. Users should never scan to find what they need.
4. **Motion orients, it doesn't entertain.** Transitions communicate state changes. No bounce, no elastic, no flourish for its own sake.
5. **Premium restraint.** Every element must justify its presence. Tighter is better than fuller. Silence is a design choice.
