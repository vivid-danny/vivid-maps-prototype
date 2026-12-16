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
- `motion` (Framer Motion's successor) — `FilterChips`, `DetailSheet`, `ListingsDrawer`, `CardRail`
- `@tanstack/react-virtual` — listings virtualization
- Vitest

## Architecture Notes

- Which prototype is live comes from the pathname, resolved in `src/app/routes.ts`:
  `/` and `/model-a` are comparison model A, `/model-b` and `/model-c` are two different
  compare tables, `/off` has no comparison affordances, and `/zones` is the zone-inventory
  prototype. Unrecognized paths fall through to model A — including `/model-d`, which was
  today's model C before the letters closed up, and the retired decision tree's old path.
  There is no alias table. `?prototype=zones` still works as an alias.
- The active comparison model deliberately does **not** live in `SeatMapConfig` and never
  touches localStorage — a stored value that disagreed with the URL is the bug `?theme=`
  already has. `App.tsx` holds it as state seeded from the pathname, pushes history when
  the prototype panel's toggle changes it, and listens for `popstate`.
- Price, Tickets, Perks and Zones are all real filters in the shared filter row, available
  under **every** comparison model — A, B, C and off. They are applied in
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
- New perks are derived from `hashString(listingId)`, not from the seeded `rng`.
  `createListingFromGroup` runs in a loop on a shared generator, so an extra draw anywhere
  in it shifts the next listing's price; a pinned price/dealScore test guards this.
- The main map implementation lives in [src/app/components/MapLibreVenue.tsx](./src/app/components/MapLibreVenue.tsx).
- Map rendering is MapLibre layer-driven, not SVG DOM-driven.
- Pins are MapLibre `Marker` overlays with React content.
- Section unavailable state still uses `feature-state`.
- Row and seat unavailable state is property-driven in the decorated detail GeoJSON.

For availability-specific constraints, see [DETAIL_AVAILABILITY.md](./DETAIL_AVAILABILITY.md).

## File Map

```text
src/app/routes.ts
src/app/components/MapLibreVenue.tsx
src/app/seatMap/components/SeatMapRoot.tsx
src/app/seatMap/modelB/
src/app/seatMap/modelC/
src/app/seatMap/maplibre/
src/app/seatMap/state/
src/app/seatMap/mock/
```

Model B (`src/app/seatMap/modelB/`):

- `ComparisonTable.tsx` — the spec table: pinned attribute column, one scrolling column per saved
  listing; `layoutMode` narrows the columns so two show on a phone. Rows come from `rows.ts`
  (`COMPARE_ROWS`, `compareCell`); `arrivesBy.ts` and `VenueMiniPlan.tsx` feed cells. The table's
  first attribute row sits flush against the shell's sticky header — there is no spacer row.
  **There is no Recommended badge.** It was removed along with `recommended.ts` — model B
  ranks nothing, and the table is purely a side-by-side read. Do not document a badge, and do
  not re-add one without asking.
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
- ADA is a `Perk` so it can be filtered, not because it is an upgrade.
- `Listing` carries two derived fields beyond `dealScore`, both computed without touching the
  seeded `rng` (a new draw in `createListingFromGroup` shifts every later listing's price):
  `viewScore` (0–10, `model/viewScore.ts` — zone ceiling × row depth, front-of-section nudge,
  obstruction penalty) and `isObstructed` (hashed, ~8%). Both are read — `viewScore` by model
  C's compare row, `isObstructed` by both tables and `RailCard`. A third, `sectionInventory`
  (`model/inventory.ts`), existed only for the decision tree's "what's going to sell out?"
  question and was removed with it; do not reintroduce a field nothing renders.
- Do not trust a single full-page headless screenshot diff of the map. The map container
  sits at a fractional offset (`top: 121.125px`), and Chrome's compositor rounds the WebGL
  layer's position inconsistently between runs — two captures of the *same* build can differ
  by ~5% of pixels, a uniform 1px vertical shift. Before calling any map diff a regression:
  run the same build twice in independent browser sessions to establish the noise floor, and
  prefer a clipped per-element capture (`Page.captureScreenshot` with `clip`) which is stable.
  Cross-check state numerically — `getBoundingClientRect`, `__map.getCenter()/getZoom()`,
  marker `style.transform` — rather than reasoning from pixels alone.
- Closing the ticket detail backs out to the **section**, not the row the listing sat in
  (`handleBackToListings`). Both `ListingsPanel` and `railListings` narrow to `selection.rowId`
  whenever it is set, so keeping it left the buyer on a one-row list at the moment they most
  want the alternatives. The camera already eased to section level there; only the selection
  was still carrying the row. The zone-row branch above it is deliberate and untouched.
- Do not document row muting as `parentMuted` feature-state driven.
- The hover-intent hook defaults to `0ms` — effectively immediate — for map and listings-panel
  hover, not a 100ms or 200ms delay. It still accepts a per-caller `delayMs` override, but no
  current caller passes one.
- There are three comparison models, selected by URL path, plus an off state. **The decision
  tree ("Find my seats") is gone** — its code, its route and its Best Match ranking were
  removed, and the remaining models closed the lettering gap behind it: today's B is the spec
  table that used to be C, and today's C is the carousel that used to be D. `/model-d` and any
  other unknown path land on model A. Do not reintroduce `decisionTree/`, `rankIndex`,
  `recommendedCount`, `loadingLabel` or the Best Match badge; `off` renders no compare chip.
  Model A is the tray flow: listings are added from the ticket detail page's Compare chip and
  the tray reopens from the compare button in the filter row.
  Model B is the spec table: listings are saved from the detail (a Compare chip on the
  photo, a Save button in the mobile sticky bar), a snackbar offers Compare from the second
  save, and the table opens as a centered modal on desktop and a near-full-height sheet on
  mobile. B is wired into `SeatMapRoot` behind `isModelB`. Where it departs from A:
  `useComparison` reconciles against the *unfiltered* `model.listings`, so a saved column
  survives the buyer narrowing filters (A and C drop it), and opening a filtered-out saved
  listing from the table *pins* it so the detail can show it; the filter-row chip reads
  "Compare (n)"; the mobile detail is a draggable `DetailSheet` over the live map rather
  than a full-screen overlay, with a header row, a sticky Save/Checkout bar and a local
  quantity (`sheetQuantity`) that does not touch the list's quantity filter; and saving
  raises a snackbar. `detailPhase` is advanced by the sheet's `onAnimationComplete` on
  mobile only; desktop model B still uses the CSS `animationend` path like A. Saved
  listings still get model A's compared-pin treatment on the map.
  Do not document `compareEnabled` or `ComparisonRow` — those were removed.
- **Model C** (`/model-c`, `src/app/seatMap/modelC/`) is an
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
    em-dash, never a missing row — `compareRows.test.ts` guards that alignment. The pinned label
    column carries its own gutter (`LABEL_INSET`, counted into `LABEL_WIDTH`); flush to the
    surface's edge the labels read clipped. `LABEL_WIDTH` is sized to the longest label and no
    wider — every pixel is taken from the listing columns. That column is **`self-start`, not
    stretched**: a stretched flex item takes the *container's* cross size, and the table is
    taller than the surface it scrolls in, so its white ran out partway down and a scrolled
    column's cells and Checkout / View-Details buttons showed through the labels. Its foot
    (`CTA_STACK_HEIGHT`) has to match the CTA stack beside it exactly.
  - A column's second CTA is **View Details**, not "View on map" — it closes the table and
    opens that listing's ticket detail (`handleViewFromComparison`). On mobile C at the
    `cards` detent the detail is `ExpandingCard`, since the full-screen overlay is gated on
    the detent, so that branch centres the card through `handleRailCenter` and expands it;
    selecting alone closed the table onto a bare map. **The table carries no Price, Fees
    or Deal Score row** — the column head above the rows already shows the price and the
    `DealScorePill`, so a row repeated them; do not re-add any of the three.
  - `useComparison` takes a `closeWhenEmpty` flag, because its auto-close would otherwise
    shut model C's surface in the frame the chip opened it. Default `true` keeps model A's
    behaviour. The rule is `closesComparisonWhenEmpty`.
  - Mobile replaces the fixed map/list split with a **draggable drawer** resting at three
    detents — `full`, `default`, `cards` (`detents.ts`). The map takes the whole area under
    model C and the drawer floats over it, resizing once per settle rather than per frame.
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
  - **Model C's map and drawer share one positioned region, and that region starts below the
    filter row.** The drawer is `absolute` to it, so `sheetTop`'s `0px` means "just under the
    chips" rather than "the top of the page" — which is what used to let the `full` detent
    cover the chip row. Bounds alone will not catch that regression; check occlusion with
    `document.elementFromPoint`.
  - An **expanded rail card takes nearly all of that region, stopping 8% short of its top**
    (`EXPANDED_TOP`, matching model B's `SHEET_SNAP.expanded`). Everything but the bottom bar
    scrolls: the seat view and the header row live *inside* the scroll container, the
    Checkout/Compare bar is pinned outside it, and the close button is absolute to the card so
    it survives the scroll. The strip it leaves is scrimmed map — that is what makes it read
    as a sheet over the venue, and the scrim has to be visible somewhere to do its job. Taken
    to the full `0px` the card reads as a panel that replaced the map rather than a sheet over
    it, and the drawer looks like it has an opaque background of its own.
  - A rail card is `RailCard`, **not** `ListingCard`. The list row is an 80px band with the
    seat view in a 100px lane, built to stack; a card alone over the map follows the
    reference's compact-card pattern instead — seat view full width across the top, perk
    badges over its lower edge, then a two-column info row with the zone accent closing its
    left edge. `sheetTop.ts` carries the geometry (`RAIL_CARD_HEIGHT`, `RAIL_TOP_GAP`,
    `RAIL_BOTTOM_GAP`); the carousel keeps real space beneath it rather than running to the
    screen edge, and `RAIL_TOP_GAP` is padding *inside* the scroller — a horizontal scroller
    cannot leave `overflow-y` visible, so without it the selected card's ring and every card's
    shadow are sliced off at the top edge. Each card
    carries its own close button and, beside it, a **bookmark that is the save control** —
    filled in the compared pin's pink when saved. With no bottom bar on the compact card, the
    bookmark is how a listing joins the comparison from the rail. Both photo controls are
    *siblings* of the card button, not children: nesting buttons is invalid HTML and the inner
    one does not reliably fire.
  - **The bookmark is the save control everywhere a listing can be saved.** `ExpandingCard`
    carries the same one (absolute to the card, beside its close button, so it survives the
    scroll) and its sticky bar is **Checkout alone, full width** — there is no Compare button
    beside it; two controls for one action read as two decisions. The full-screen
    `TicketDetailHeader` chip keeps its label ("Compare" / "Added") but its glyph is now the
    same bookmark, outline morphing to filled, for models A, B and C alike — changing it in
    one would have put A and C on different save languages. The compared **map pin** carries
    the same filled bookmark (`Pin.tsx`), not the old `Columns3` glyph: the pin is the map's
    echo of a save, so it reads in the save language rather than the compare-table one.
  - A rail set that **fits the viewport is centred**, not left at the edge inset: `CardRail`
    takes `max(EDGE, (viewport - totalSize) / 2)`. One matching ticket parked at the left edge
    reads as a list that was cut off.
  - `RAIL_CARD_HEIGHT` is sized to the info row's **right** column — pill, "Fees Incl." and
    the price, 64px of text plus 10px of air top and bottom. Sized to the left column instead
    (section + row) the card's own `overflow-hidden` clips the price's last line.
  - **The mobile map container tracks the drawer at `full` and `default`.** Its height is
    the drawer's own `sheetTop`, so the venue stays centred in what the buyer can actually
    see instead of behind the sheet; `map.resize()` runs once on settle, which preserves the
    centre point. At the **`cards`** detent the container is instead `100%` — the canvas runs
    full-bleed under the floating cards, because sized to the drawer's top the strip behind
    them is the page's own white background and the cards read as sitting in a panel. The
    venue still centres in the visible part: `handleDrawerSettled` sets camera padding
    (`map.setPadding`, bottom `RAIL_STRIP_HEIGHT`) rather than refitting, which would throw
    away the buyer's zoom.
  - The map's info button sits **top-right** of the map region at `right-3 top-3`, at `z-[35]`
    — above the pins, below the expanded card's scrim, so it dims with everything else rather
    than floating bright over a ticket-detail sheet. The reset-map control cluster
    (`top-4 left-4`) is on that same layer **on mobile C only** (`mapControlLayer` in
    `SeatMapRoot`); at `z-[40]` it sat above the `z-[39]` scrim and stayed bright over the
    sheet. Everywhere else — including desktop C — there is no scrim to get under, so it keeps
    `z-[40]`. Both class names are written out in full because Tailwind only emits what it can
    see in the source.
  - **`mapArea` is built once and mounted in one of two places**: inside model C's positioned
    map/drawer region on mobile, or directly in the row every other model uses. It was two
    identical copies, which is how one of them came to be a z-index behind the other. Keep it
    one element.
  - `TicketDetailEventInfo`'s `divider` prop **defaults to `true`**, so `ExpandingCard` passes
    `divider={false}` explicitly. Omitting it still drew a rule immediately under the "See all
    tickets in this section" link, boxing the link between two hairlines. Model B's
    `DetailSheet` passes `divider` on purpose and is left alone.
  - At the `cards` detent the list becomes a horizontal snap rail (`CardRail`, virtualized).
    **Tapping a price pin drops to `cards`** with that card centered: `SeatMapRoot` wraps the
    map's `onSelect` (`handleMapSelect`) rather than watching selection in an effect, since an
    effect cannot tell a pin tap from a row tap. The mobile full-screen detail overlay is
    therefore gated on `drawer.detent !== 'cards'`, not on `viewMode` alone.
  - An **expanded card raises a scrim** over the rest of the page — the strip of map above it,
    the filter row and the event header. Without it that live chrome butts straight up against
    a ticket-detail surface. The scrim puts the card on its own layer and gives the buyer the
    usual tap-outside way out. The drawer itself keeps no background at this detent; the white
    belongs to `ExpandingCard`.
  - **A row tap in the vertical list still opens the full-screen `TicketDetail` page**, as in
    model A. So mobile model C has two detail treatments, one per route in: the full-screen
    page from the list, and `ExpandingCard` from the rail — same information via the same
    `TicketDetail*` components, different chrome. The card gives its sticky bar to Checkout
    and saves from the bookmark on the photo; the page keeps the floating chip.
  - `railListings.ts` mirrors `ListingsPanel`'s own section/row filter and sort for the rail.
    If the panel's rule changes, change this with it.
  - **The rail and the vertical list are two renderings of one set.** Both read the *live*
    selection, so dropping to the rail and raising the list back up never changes which
    listings the buyer is looking at. `railSelection` — a copy of the selection frozen when
    the drawer reached `cards` — is gone; it is what let the carousel drift out of step with
    the map and left stale narrowing behind in list mode. Do not reintroduce it.
  - **`handleRailCenter` must not narrow and must not toggle.** It marks the centred
    listing (`setSelection`, `listingId`/`seatIds` only — never `sectionId`/`rowId`) and
    eases the camera to that section at the buyer's own zoom. Going through
    `viewState.handleSelect` was the sync bug: `handleSelect` *toggles*, so centring a card
    in the already-selected section read as a second tap and cleared the selection, which
    widened the rail, which scrolled to a card in another section, which selected that one.
    It also returns `prev` unchanged when the listing is already selected, and `CardRail`
    skips `scrollToIndex` when it is already resting on that card — the rail is derived from
    the selection, so either write alone would loop scroll → settle → select → rebuild.
    `navigateFn` is the wrong panner here: it zooms to row level, which flips `displayMode`
    mid-swipe.
  - The **reset-map control shows for a zoomed-in map, not only a selection**
    (`canResetMap = hasActiveSelection || displayZoom >= ROW_ZOOM_MIN`). In carousel mode the
    map is the whole screen, so a buyer who pinched in with nothing selected is the common
    case, not the edge one.
  - **A save raises a confirmation banner edge to edge at the top**, 8px clear of the top,
    left and right edges (`placement="top-full-bleed"`), page-level at `z-[70]` rather than
    inside the map/drawer region — a save from `ExpandingCard` would otherwise be dimmed by
    that card's own `z-[39]` scrim. It is model B's `SaveSnackbar`, same copy and timing;
    which models confirm a save is `showsSaveSnackbar` in `behavior/comparison.ts`. The
    bottom edge was not available: the drawer holds it at `full`/`default`, the rail at
    `cards`, the expanded card's Checkout bar when expanded. It lands **over the event
    header** on mobile and the site header on desktop — above the filter row, not tucked
    under the Compare chip. Full width is also what keeps it legible on desktop, where a
    centred pill sat on the site's navy promo strip and lost its figure/ground. All three save controls route through one `toggleCompareWithFeedback` in
    `SeatMapRoot`, which reads `saveFeedbackForToggle`: an add raises, a remove *dismisses*
    any pill still standing (the same bookmark does both, so a stale "Saved!" would be
    describing a listing that is gone), and an add at `MAX_COMPARISON` does nothing because
    `toggleComparison` drops it silently. Opening the comparison surface dismisses the pill
    too — it is hidden under the surface but its timer keeps running, so a close inside four
    seconds replayed the entrance as if a new save had happened. **Every banner says the same
    thing and offers the same action** (`saveMessage(sectionLabel)` + `'Compare'`,
    `buildSnackbar`), the first save included and whichever control saved it — copy or an
    action that comes and goes between saves makes the buyer read the banner again to work
    out which kind this one is, and the count it used to key off is already on the Compare
    chip. The copy is "Saved Section 348 for comparison!", resolved from the **unfiltered**
    `model.listings` because model B can save a listing the current filters exclude, and
    falling back to "Saved for comparison!" for a listing with no section label. The message
    is `truncate`d: it is as long as the longest section label, and wrapping would grow the
    banner and shift the Compare button down mid-save. There is one toast in the prototype;
    do not add a second string for it.
  - **Banners stack, they do not share the row.** The live region is a `grid` and every
    banner sits at `[grid-area:1/1]`, so a save during the previous one's exit overlaps it
    rather than splitting the width — as flex siblings the copy wrapped mid-exit. The
    incoming banner is later in the DOM, so it paints over the outgoing one. The banner has **no close
    button** — it clears itself after 3s (`SNACKBAR_DISMISS_MS`) and animating out is the
    reverse of animating in, which is why `SaveSnackbar` is a `motion` component inside an
    `AnimatePresence` rather than a CSS keyframe: the CSS could not hold the outgoing banner
    one frame past the state that described it. 8px radius, not a pill — fully rounded it read
    as something to press. `SaveSnackbar` takes one `placement` prop rather than separate
    offset, width and direction props: a banner pinned to the top that rises from below
    reads as leaving, and one pinned 8px from both side edges has to fill the width between
    them, so the three travel together and a mismatched combination is not representable.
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
