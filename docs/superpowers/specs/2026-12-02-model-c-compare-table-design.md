# Model C — Compare as a table

Date: 2026-12-02
Status: design, approved pending implementation
Reference: Figma "Concept 5 — Details inside the list" — file `MfHlk3jwbWStMV5ahY4gXy`, node
`250:116`. Local screenshot at `.context/figma-250-116.png`.

The reference is mobile-only and belongs to another product, so its visual styling is not
binding — the *pattern* is. Two elements visible in it are **out of scope**: the
"☆ Recommended" chip in the filter row (a filter from a neighbouring concept; model C adds no
new filters) and the "Zoom" affordance on the seat view. Builder's call, recorded here so
neither gets built by accident.

## Intent

Add a fourth comparison prototype, reachable at `/model-c`, that tests a different answer
to the same question models A and B test: *how does a buyer decide between two or three
listings they like?*

- **Model A** answers it with a tray of the same listing rows the buyer picked from.
- **Model B** answers it by never making the buyer compare — it asks questions and re-ranks.
- **Model C** answers it with a **spec table**: attributes down a pinned left column, one
  scrollable column per saved listing, so differences line up and can be read across.

The second half of model C is the mobile shell the Figma concept puts around it: ticket
details arrive as a **draggable sheet** rather than a full-screen page, with a dedicated
header row and a sticky bottom bar whose two buttons are "Save to compare" (outline) and
"Checkout" (filled). Saving raises a snackbar that both confirms and, on the second save,
offers Compare as an action.

## Why now

The prototype deck exists so these models can be put in front of buyers side by side. A and
B are built; C is the table variant that hasn't been tried. Success is a `/model-c` a
reviewer can open next to `/model-a` and `/model-b` in the same session, on desktop and on a
phone, and form an opinion without being told what to look at.

## Goals

- `/model-c` is a complete, demoable flow: filter row → listing/pin → ticket details → save →
  snackbar → compare table → back.
- The table reads as a table: pinned attribute column, horizontal scroll across listing
  columns, every cell filled from real generated listing data.
- Desktop opens the table as a **centered modal**; mobile as a **near-full-height sheet**.
- Mobile ticket details are a draggable sheet with two snap points.
- A and B behave exactly as they do today. No shared file changes its behavior for them.

## Non-goals

- Changing model A's tray, model B's decision tree, or the `/off` and `/zones` prototypes.
- Making the compare surface pluggable or otherwise abstracting over A and C. Two cases
  don't earn it, and `routes.ts` says so explicitly.
- A general toast/snackbar system for the app. Model C's snackbar lives in model C.
- Desktop ticket details as a sheet or modal. Desktop keeps the right-panel detail.
- Real checkout. The Checkout button is the same inert control it is today.

## Anti-goals

Things that would make this a failure even if it technically worked:

- **Divergence that isn't deliberate.** What must not differ between models is the *map*. If
  model C's venue, pins, filters or paint behave differently from A's, the comparison between
  models stops being about comparison and starts being about bugs. This is the anti-goal that
  chose the approach.
- **A table that is really a stack of cards.** If the attribute labels scroll away with the
  columns, or each column repeats its own labels, the pattern under test is gone.
- **A sheet that fights the map.** Drag on the detail sheet must not steal pinch/pan
  gestures from MapLibre underneath, and the sheet must not leave the map resized wrong
  when it closes.

## Constraints

- React 19, TypeScript, Vite 6, Tailwind 4, MapLibre GL JS 5, `motion`, Vitest. No new
  dependencies — `motion` already ships and covers the drag.
- `npm install` after every branch switch (this worktree's `node_modules` goes stale and
  the failure reads as a bad import).
- The route is the single source of truth for which model is live. It does not go through
  `SeatMapConfig` and never touches localStorage.
- Perks are AND, zones are OR, an empty filter set constrains nothing — model C inherits all
  of this unchanged by reusing `useSeatMapPrototypeViewState`.
- `MAX_COMPARISON` is 5. The table must stay readable at 5 columns, which is what the
  horizontal scroll is for.
- Light mode. Pink `#CE3197` restrained to CTAs and map fills. The table's chrome is
  white/gray.

## Approaches

Four were considered; the chosen one emerged from the conversation rather than from the
original three.

1. **Extend in place.** Add `'c'` to `ComparisonModel`, branch inside the existing
   `SeatMapRoot`, and put model C's new components in their own folder. One code path, so the
   map and filters can't drift — but `SeatMapRoot` is already 778 lines and grows `isModelC`
   branches in both the desktop and the mobile tree.

2. **Fork the root.** A `SeatMapRootC.tsx` with its own copy of the map, filter and panel
   wiring, mounted by its own route. Total freedom to restructure the mobile shell with zero
   risk to A and B — at the cost of duplicating roughly 780 lines of map plumbing. Chosen
   first, then reconsidered once the drift surface was enumerated (below).

3. **Extract a pluggable compare surface** (a `CompareSurface` slot plus a
   `DetailShell: overlay | sheet` chosen per model). Dropped: `routes.ts` states that adding a
   variant is one more entry and no abstraction is waiting for it. Building the abstraction
   for the second case inverts that, and a prototype deck is exactly where premature shared
   structure hurts most.

4. **Fork the surfaces, branch inside the shared root. ← chosen.** Model C's compare table,
   mobile detail sheet, sticky bar and snackbar live in their own folder, duplicated from
   nothing and shared with nothing. `SeatMapRoot` stays single-copy and gains a short, gated
   set of `isModelC` branches.

**Decision: approach 4.** Daniel chose the full fork first, to avoid cross-contaminating A and
B, then revised after the drift surface was laid out concretely. What a fork would have
duplicated, and what each copy would cost when it diverged:

- The `<LazyMapLibreVenue>` prop block (~28 props). A 29th prop lands in one copy; model C
  silently renders the old behavior, with no type error and no failing test.
- The `FilterChips` prop block (~20 props, already written twice for desktop and mobile, so a
  fork makes four copies). This is the most active area in the repo — the last three commits
  added perks, zones and price bands. The next filter would be missing from C.
- The tuned fixes whose value isn't visible in the code: `navigateFn`'s `panOnly` branch and
  mobile zoom clamp, `isResettingRef` suppressing zoom propagation so `displayMode` can't flip
  mid-reset and flash extra pins, `panelSelectionRef` freezing panel selection during detail
  entry to prevent a flash, and `handleZoomChange`'s bail-out that stops a pinch re-rendering
  the tree every frame. A three-line fix to any of these feels local and would not be carried
  across.
- The three theme-derivation memos (~60 lines of pure memo, no model opinion).
- `startupConfig` + `syncToUrl`. A fifth URL param would work on `/model-a` and be ignored on
  `/model-c` — the exact bug class `routes.ts` already complains about.

The asymmetry is what settled it: a difference in the **compare surface** between A and C is
the thing under test, while a difference in the **map** is a confound — a reviewer would form
an opinion about pins or paint that is really an opinion about which copy got the last fix.
That is the stated anti-goal. Approach 4 duplicates only the former.

Cost accepted: `SeatMapRoot` goes from ~778 to ~800 lines. A fourth model would add a similar
increment, at which point approach 3 starts to earn its keep. This design does not commit
either way.

## What gets built

### Routing

- `ComparisonModel` gains `'c'`. `ROUTES` gains `/model-c`. `PATH_BY_COMPARISON_MODEL`
  gains `c: '/model-c'`. `routes.test.ts` gains the cases.
- `App.tsx` needs no change beyond types — `SeatMapRoot` already receives `comparisonModel`
  and handles every seat-map model. The prototype panel's model toggle gains a "Model C"
  option (`PrototypeControls`' label map).
- Unrecognized paths still fall through to model A.

### `src/app/seatMap/compareTable/` (new)

Mirrors how `decisionTree/` holds model B's pieces.

- **`ComparisonTable.tsx`** — the table itself. CSS grid:
  `grid-template-columns: <label col> repeat(n, <column width>)`, the label cells
  `position: sticky; left: 0` with a white background and a right hairline, the grid in a
  horizontally scrolling container. No JS measuring, no virtualization — five columns at most.
  Rows, in Figma order, each sourced from real `Listing` data:

  | Row | Source |
  |---|---|
  | Seat view | `seatViewUrl` thumbnail |
  | Location | `VenueMiniPlan` (below) |
  | Price | `formatPrice(price)` + " ea", with the same "Fees Incl." qualifier `PriceStack` prints. **Builder's call:** the cell does *not* surface `feePerTicket` — no production component does, every existing surface treats `price` as fee-inclusive, and a table that disagrees with the card the buyer just saved from is the one thing the goals rule out. |
  | Deal score | `DealScorePill` — reused, so the table and the cards can't disagree. **Builder's call:** below 6.0 the pill renders nothing by design, so the cell falls back to an em dash, and `rows.test.ts` pins that. |
  | Section | `sectionLabel` |
  | Row & seats | `rowNumber` + `seatIds`, or the unmapped-section copy when `rowNumber` is null |
  | Delivery | `delivery.label` |
  | Arrives by | derived (below) |
  | Clear view | `!isObstructed` → ✓ / — |
  | Seated together | `quantityAvailable > 1` → ✓ / — |
  | Instant delivery | `delivery.method === 'instant_download'` → ✓ / — |

  A "Recommended" badge sits above one column. **Builder's call, stated here:** recommended =
  the highest `dealScore` among the saved listings, ties broken by lower `price`; no badge
  when fewer than two are saved, since there is nothing to recommend between. This is the only
  ranking in model C — there is no decision tree here.

  Header: `Compare (n)` on the left, `Clear all` and a close `X` on the right.

- **`CompareShell.tsx`** — the modal/sheet wrapper. Desktop: centered modal over a
  `bg-ink/40` backdrop, max ~`min(960px, 90vw)` wide and `80vh` tall. Mobile: bottom sheet at
  `92vh` with the drag-handle affordance. Reuses the four-phase
  `closed → entering → open → exiting` machine from `ComparisonView` so content stays mounted
  through the exit, and Escape closes.

- **`VenueMiniPlan.tsx`** — the Location cell. A small SVG of the venue with the listing's
  section lit and the rest grey, built from the same `sections.geojson` the map style already
  fetches (so it is cache-warm), projected into a viewBox. **This is the most expensive row in
  the table.** If it proves fiddly, the agreed fallback is a cell showing the section's zone
  label with its `getZoneColor` swatch — honest, cheap, and still answers "where is this".
  `zoneInventory/VenuePlan.tsx` is *not* reusable: it draws the zone prototype's own stadium
  rings, not this venue.

- **`SaveSnackbar.tsx` + `useSaveSnackbar.ts`** — one dark pill, bottom-anchored above the
  sticky bar, auto-dismissing, with an explicit `X`. Copy, straight from the Figma:
  - first save → "Saved! Pick another and we'll line them up side by side." (no action)
  - second and later saves → "Saved! Ready to compare whenever you are." with a **Compare**
    action that opens the table
  - **Builder's call:** un-saving shows no snackbar. A confirmation for an undo is noise.
  - **Builder's call:** auto-dismiss at 4s, reset on a new save, and the timer pauses never —
    this is a prototype, not a live region needing hold-to-read.

- **`DetailSheet.tsx`** — the mobile draggable wrapper. `motion`'s `drag="y"` with two snap
  points:
  - **peek, ~60vh** — the sheet opens here. Shows the drag handle, the header row, the seat
    view, the price/deal block and the sticky bar, with the map still visible above it.
  - **expanded, ~92vh** — reached by dragging up; the Figma's screen 1 is this state. Delivery,
    perks, event info and the rest scroll here.

  Release picks a snap point by velocity first, then by nearest position. Dragging down past
  peek dismisses. Decided with Daniel: the sheet opens at peek, not expanded — "expanded via
  dragging" has to mean something expands. `dragElastic` kept low so it reads as
  premium rather than bouncy — motion orients, it doesn't entertain. Drag listeners live on
  the handle and the header row only, so content scroll and the map below keep their
  gestures.

- **`DetailSheetHeader.tsx`** — the dedicated header row the Figma adds: a close `X`, then
  section label with row/seats beneath it, then the ticket-quantity select on the right.
  Quantity here is the same `initialQuantity` the detail already receives from the filter
  row.

- **`DetailStickyBar.tsx`** — the sticky bottom bar: "Save to compare" / "Saved" as an
  **outline** variant of the primary button, beside a filled "Checkout". Equal widths, as in
  the Figma. When the saved set is full and this listing isn't in it, the save button is
  disabled with the existing `MAX_COMPARISON` title copy.

### Reused unchanged

`useComparison`, `behavior/comparison.ts`, `useSeatMapPrototypeViewState`,
`useSeatMapController`, `useLayoutMode`, `FilterChips`, `FilterSheet`, `ListingsPanel`,
`ListingCard`, `MapLibreVenue`, `EventDetails`, `SiteHeader`, `DealScorePill`,
`TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`, `TicketDetailPerks`,
`DetailPrimitives`.

`useComparison` already caps at 5 and closes the surface when the set empties.

**One deliberate divergence, decided with Daniel:** `useComparison` resolves saved ids against
the *filtered* listing set, so narrowing a filter past a saved listing drops it. In model A's
tray that reads as a slot freeing up; in a spec table a column vanishing — or the whole table
closing — because the buyer moved the price band reads as a bug. Under model C, saved columns
**persist**: `SeatMapRoot` hands `useComparison` the unfiltered `model.listings` when
`isModelC`, so a saved listing stays in the table regardless of the filter state. Model A's
call site is the same expression it is today.

Implementation note: `reconcileComparison` drops ids absent from the set it is given, so
passing `model.listings` is sufficient — no change to `behavior/comparison.ts` is needed, and
the cap, the toggle and the ordering all keep working. The Compare chip's count therefore
counts saved listings, not visible ones.

### `SeatMapRoot.tsx` — changed additively

Every branch below is gated on `isModelC`, so models A, B and `off` take exactly the paths
they take today. This is the complete list; anything beyond it is a design change, not an
implementation detail.

1. `const isModelC = comparisonModel === 'c'`, beside the existing `isModelA`.
2. `useComparison(isModelC ? model.listings : viewState.listings)` — this single line is the
   whole "saved columns persist" decision. See the note under *Reused unchanged*.
3. `showCompare={isModelA || isModelC}` on both `TicketDetail` call sites.
4. One ternary in the mobile detail block:
   `isModelC ? <DetailSheet …/> : <div className={`detail-panel--${detailPhase}`}><TicketDetail …/></div>`.
   Both arms are a single component call.
5. Two new siblings at the root, beside `<ComparisonView>`:
   `<CompareShell isOpen={isModelC && comparison.isComparisonOpen} …/>` and
   `{isModelC && <SaveSnackbar …/>}`, plus the `useSaveSnackbar` hook call.
6. A small helper so the `detail-underlay--*` class can be empty while model C's sheet sits at
   peek (see `DetailSheet`).

`FilterChips` already receives `comparisonModel`, so the Compare chip's branch lives inside
that component and the root needs no change for it.

**The one shared-state awkwardness.** `detailPhase` drives both mount lifecycle *and* CSS
animation today. Model C wants the lifecycle but not the animation — `motion` owns its sheet's
movement. So: `detailPhase` keeps owning mount/unmount for all models, `DetailSheet` advances
it through `motion`'s `onAnimationComplete` where A and B use `onAnimationEnd`, and a comment
at the phase machine says so. Half-used shared state reads as a bug to the next person
otherwise.

### Changed, additively, elsewhere

- `FilterChips` gains `comparisonModel === 'c'` to its compare-chip branch. Under C the chip
  reads **"Compare (n)"** rather than the bare count model A shows, matching the Figma, and
  **appears on first save** — it is absent at zero. Model A's chip is untouched.
- `TicketDetail` gains nothing. Model C's mobile detail composes the shared *sections* inside
  `DetailSheet` rather than wrapping `TicketDetail`, because the header and the sticky bar
  replace `TicketDetailHeader` and `TicketDetailCheckout`. Desktop model C keeps `TicketDetail`
  as-is with `showCompare` driving a save chip.
- `TicketDetail` and `TicketDetailHeader`'s `showCompare` doc comments read "Model A's
  add-to-tray affordance". Update to name A and C.

### Decided behavior

- **Desktop save control:** stays the photo-overlay chip in `TicketDetailHeader`, relabeled
  nothing — the Figma is mobile-only and has no desktop answer, and inventing a desktop
  sticky bar would be a second untested change inside the variant.
- **Snackbar on desktop:** yes, same component, bottom-center over the sidebar. Without it
  the desktop flow loses the Compare action entirely.
- **Opening a listing from the table:** closes the table and opens that listing's detail,
  same as model A's `handleViewFromComparison`, including its guard against closing a detail
  that is already open.
- **Removing from the table:** `Clear all` empties the set and closes. Per-column removal is
  **not** in the Figma and is left out; a buyer who wants a column gone re-opens the listing
  and un-saves. Noted as the most likely first piece of review feedback.
- **Saved listings on the map:** model C keeps model A's compared-pin treatment —
  `comparedListingIds` is passed through unchanged, with no model branch. Saving means the same
  thing in both models ("this is a candidate"), so the same pin marking is honest rather than
  divergent.
- **Map behavior under the mobile sheet:** the sheet is a sibling of the page, like today's
  detail overlay, and the page recedes under it with the existing
  `detail-underlay--*` treatment. `map.resize()` is **not** called on drag — only on open and
  close settle — so dragging doesn't thrash the canvas. A peek→expanded settle does **not**
  count as an open: no `resize()` fires on it. **Builder's call:** the page behind the sheet
  recedes with `detail-underlay--*` only once the sheet reaches expanded; at peek the map
  stays at full opacity, since the point of peek is that the map is still the thing you are
  looking at.

## Testing

Unit tests, in the style of the existing `behavior/` and `decisionTree/` tests:

- `routes.test.ts` — `/model-c` resolves to `{ prototype: 'seatMap', comparisonModel: 'c' }`;
  `PATH_BY_COMPARISON_MODEL.c` round-trips.
- `compareTable/rows.test.ts` — the attribute-row derivation: every row's cell value for a
  known listing, including the null-`rowNumber` unmapped case and both delivery methods.
- `compareTable/recommended.test.ts` — the recommended-column pick, including the tie-break
  and the no-badge-below-two rule.
- `compareTable/arrivesBy.test.ts` — the derived date, including that it is stable for a
  given listing (no `Date.now()` in render).
- `useSaveSnackbar` — first-save vs. later-save copy and the presence of the Compare action.

No test pins pixel layout. Per CLAUDE.md, a single full-page headless screenshot diff of the
map is not trustworthy; visual checks are per-element captures and numeric cross-checks.

Manual verification before handing over: `/model-c` on desktop and at a 375-wide viewport,
plus `/model-a` and `/model-b` re-checked to confirm they are byte-identical in behavior.

## Derived data the builder must define

**"Arrives by"** is not a field on `Listing`. It has to be derived without drawing from the
seeded `rng` — a new draw inside `createListingFromGroup` shifts every later listing's price,
and a pinned test guards that. Derive it in the compare-table module instead, from
`hashString(listingId)` plus `delivery.method`, formatted against `eventInfo.eventDate`. Same
hashing approach the perks already use.

`eventInfo.eventDate` is a **pre-formatted display string** (`'Sat, Jul 5, 2025 at 4:05pm'`),
not an ISO date, and the live mock's date is in the past relative to today. Decisions:

- Parse the date portion of `eventDate` once into a `Date`; do not consult `Date.now()`.
- Offsets, hashed per listing: `instant_download` arrives 1–3 days before the event,
  `mobile_transfer` 2–6 days before. Instant is always sooner than the slowest transfer.
- Format as weekday + short month + day ("Sat, Dec 5"), matching the Figma. No year — the
  column is narrow and the event year is already on the page.
- A past event date is fine. The derivation is purely relative, so it yields a consistent
  past date rather than a clamped or re-based one, and the test pins it.

## Left to the builder

- Exact column width and the label column's width. Figma is 335 wide; pick what keeps two
  columns visible on a phone and reads as a table, not a list.
- Snackbar entry/exit easing and offset above the sticky bar.
- Whether `DetailSheet`'s peek height is a fixed px or a fraction — whichever keeps the
  header row and the seat view both fully visible at 375×812.
- Where the "Recommended" badge sits relative to the seat-view cell (above the column vs.
  overlaid), as long as it clearly belongs to one column.
- Where in `SeatMapRoot` the `isModelC` branches read most clearly, as long as the set stays
  the six listed above and each is gated.

## Documentation to update when this lands

- `CLAUDE.md` — the "two comparison models" paragraph becomes three, and the route list in
  the architecture notes gains `/model-c`.
- `PROJECT.md`, `INTERACTION.md` — model C's surfaces.
- A short `COMPARE_TABLE.md` if the table's row set needs its own home, in the style of
  `DECISION_REASONS.md`.
