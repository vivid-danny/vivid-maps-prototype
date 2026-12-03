# Model D — compare table, draggable mobile panel, cards that expand in place

Design doc. 2026-12-02.

Reference: Figma [Seat Map, node 250:132](https://www.figma.com/design/MfHlk3jwbWStMV5ahY4gXy/Seat-Map?node-id=250-132)
— "Concept 2 — Card that expands in place". Saved locally at
`.context/figma/concept2.png` and `.context/figma/compare-sheet.png`.

## Intent, and why

We are testing several variations of ticket comparison against each other. Model A
(the tray) and model B (the decision tree) already ship as separate prototypes at
separate URLs. Model D is a third variation of the same job: an **alternative
approach to comparison**, built to be put in front of buyers beside A and B.

Its three bets, as against model A:

1. Comparison is a **table**, not a stack of listing rows — attributes line up
   across listings so they can be read down a row instead of held in the head.
2. Compare is a **destination you can always get to**, not an affordance that
   appears once you have picked something.
3. On mobile, the map and the list **share one draggable surface** rather than
   splitting the viewport at a fixed line, and a listing opens **in place**
   rather than as a full-screen page.

Because it is a variation under test, the venue map, the filters, the listing
model and the pins must behave **identically** to model A. Any difference there
shows up in testing as a difference between models that is not the thing we are
testing.

A separate agent is concurrently building **model C**. This work is model **D**.

## Goals

- A third comparison prototype at `/model-d`, selectable from the prototype
  panel, shareable as a link.
- Model A, model B and off are **behaviourally unchanged**. Model A's tray, its
  count-gated chip and its right-hand comparison panel all still work as they do
  today.
- Desktop: a persistent Compare chip in the filter row; a centered **modal**
  comparison table with a pinned left label column and horizontally scrolling
  listing columns.
- Mobile: the same table in a sheet that reaches ~92% of viewport height.
- Mobile: the listings panel is draggable between three detents — full-screen
  list, the default split, and collapsed to a horizontally swipeable card rail
  over a full-bleed map.
- Mobile: tapping a price pin drops the panel to the card rail with that
  listing's card centered.
- Mobile: a card in the rail taps open **in place** into a taller card carrying
  ticket-detail content, with a dedicated header row and a sticky bottom bar
  (Checkout, plus Compare as an outline variant). An X at the top right collapses
  it back to the rail.

## Non-goals

- Changing the venue map, pin rendering, filters, sort, listing generation, zone
  colors or availability rules. Model D touches none of it.
- Changing model A's comparison surface, or model B's decision tree.
- Desktop list or desktop ticket detail changes. On desktop, model D differs from
  model A in exactly two places: the chip is persistent, and the comparison
  surface is a modal instead of a right-hand panel.
- Persisting comparison picks across reloads. Comparison state stays in memory,
  as it is in model A.
- Honouring the reference file's blue/secondary-brand styling. Model D uses this
  prototype's own tokens (`DESIGN.md`): light mode, Vivid pink as the single
  accent, GT Walsheim.

## Anti-goals

Things that would make this a failure even if it worked:

- **A shared abstraction over the three comparison models.** `routes.ts` says it
  outright: a variant is one route entry and one `ComparisonModel` member, and no
  abstraction here is waiting for it. Generalizing would force edits into model
  A's surfaces, which is the opposite of forking.
- **Drift in the map between models.** If model D's map pans, zooms or paints
  even slightly differently from model A's, the comparison test is contaminated.
- **A table that truncates.** The whole bet is that attributes line up and can be
  read. A column that shortens "Mobile Ticket Transfer" to "Mobile Tick…" loses
  the comparison it exists to make. Columns keep their width and the table
  scrolls, exactly as the filter chip row already does behind `ScrollRow`.
- **Drag that fights the list.** A vertical drag that steals scroll from the
  listings, or a horizontal swipe that steals it from the rail, makes the panel
  feel broken rather than direct.
- **Bounce, elastic or flourish.** `DESIGN.md` principle 4: motion orients. Drag
  settles into a detent; it does not overshoot for personality.

## Constraints

From the codebase, not negotiable without a separate decision:

- `ComparisonModel` is `'a' | 'b' | 'off'` in
  `src/app/seatMap/decisionTree/types.ts`. Model D adds `'d'`.
- The live model comes from the **pathname**, resolved in `src/app/routes.ts`.
  It never goes through `SeatMapConfig` and never touches localStorage. `App.tsx`
  seeds state from the path, pushes history on toggle, listens for `popstate`.
- `MAX_COMPARISON` is **5** (`behavior/comparison.ts`). The reference frame says
  "List full" at 4. **We keep 5, shared with model A** — *Daniel's decision.*
  Model A stays byte-identical, which is what keeps the variants comparable; the
  reference's 4 was a different product's call.
- `useComparison` reconciles its ids against the **quantity-filtered** listing
  set; a compared listing that drops out of the filter drops out of the
  comparison. Model D inherits that unchanged.
- Hover is disabled on mobile throughout (`disableHover={isMobile}`), and the
  hover-intent hook defaults to 0ms.
- `useLayoutMode` splits mobile/desktop at `max-width: 800px`.
- `MOBILE_MAP_HEIGHT` is `35dvh` today — that becomes model D's middle detent.
- The listings list is virtualized with `@tanstack/react-virtual`. The card rail
  must be too; the filtered set can run to hundreds of listings.
- Animation uses `motion` (Framer Motion's successor), already a dependency and
  already used by `ListingsPanel`, `FilterChips`, `DecisionPanel`,
  `DecisionChips`. Enter/exit phases for overlays use the 4-phase
  `closed/entering/open/exiting` machine with CSS classes in
  `src/styles/index.css`, as `ComparisonView` and the detail overlay do.
- `npm install` after every branch switch — this worktree's `node_modules` goes
  stale silently and reports it as an unresolvable import.
- **Concurrent work:** a separate agent is adding model C. Both touch
  `ComparisonModel`, `ROUTES`, `PATH_BY_COMPARISON_MODEL`, `COMPARISON_MODELS`,
  `COMPARISON_MODEL_LABELS` and `FilterChips`. Model D's edits to those six
  places must stay additive and minimal so the merge is a union, not a rewrite.

## Approaches

Three were on the table.

**1. Fork the surfaces; branch inside the shared `SeatMapRoot`.** New
`ComparisonModel` member, new route, new directory of model-D-only components.
`SeatMapRoot` grows `isModelD` branches the way it already carries
`comparisonModel === 'b'` ones. One map wiring, one view-state hook, shared by
all models. Costs: `SeatMapRoot` is already 778 lines and gets longer.

**2. Fork `SeatMapRoot` too.** A `SeatMapRootD.tsx`, routed separately, free to
lay out mobile however it likes. Costs: ~780 duplicated lines including all
MapLibre wiring, filter plumbing and the detail phase machine; every later map or
filter fix has to land twice, and the two drift.

**3. Abstract a "comparison surface" interface all three models implement.**

**Chosen: 1.** Daniel picked it. What varies between A and D is the comparison
and listings *presentation*, not the venue map, and keeping the map bit-identical
across models is what makes the variants comparable at all — which is approach
2's specific failure mode. Approach 3 was dropped before the choice: it
contradicts `routes.ts`'s stated design and would require editing model A's
surfaces to fit a shared shape.

## The design

### Routing and selection

| Where | Change |
|---|---|
| `decisionTree/types.ts` | `ComparisonModel` gains `'d'` |
| `routes.ts` | `'/model-d': { prototype: 'seatMap', comparisonModel: 'd' }`; `PATH_BY_COMPARISON_MODEL.d = '/model-d'` |
| `PrototypeControls.tsx` | `COMPARISON_MODELS` gains `'d'`; label `'Model D'` |
| `SeatMapRoot.tsx` | `const isModelD = comparisonModel === 'd'` beside the existing `isModelA` |

Unrecognized paths still fall through to model A. `?prototype=zones` still works.

### New files

```
src/app/seatMap/compareTable/
  CompareTable.tsx        the grid itself — pinned label column + scrolling columns
  CompareTableModal.tsx   desktop shell (centered modal)
  CompareTableSheet.tsx   mobile shell (~92dvh bottom sheet)
  rows.ts                 pure: Listing -> ordered attribute rows
  rows.test.ts
src/app/seatMap/modelD/
  ListingsDrawer.tsx      the draggable mobile panel, owns the three detents
  CardRail.tsx            horizontal snap rail of listing cards
  ExpandingCard.tsx       a rail card that morphs into ticket detail in place
  detents.ts              pure: drag offset + velocity -> detent
  detents.test.ts
  useListingsDrawer.ts    detent state, and the pin-tap -> 'cards' transition
```

Reused unchanged: `useComparison`, `behavior/comparison.ts`, `ListingCard`,
`TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`,
`TicketDetailPerks`, `DetailPrimitives`, `DealScorePill`, `PriceStack`,
`MetaLine`, the whole MapLibre layer.

Not touched: `ComparisonView`, `ComparisonCard`, `PriceFacts` — model A's.

### The Compare chip

`FilterChips` gates its compare chip on `comparisonModel === 'a' && comparedCount > 0`.
That becomes:

```ts
const showCompare =
  !!onOpenComparison &&
  (comparisonModel === 'a' ? comparedCount > 0 : comparisonModel === 'd');
```

Under model D the chip is **always present and always clickable**, in the same
slot model A's occupies (after the quantity/filter controls on desktop, last on
mobile). It reads `Compare` at zero and `Compare (n)` above — a count in
parentheses, matching the row's existing rule that a chip names itself and counts
its own selections rather than naming a selection.

At zero it still opens the surface, which carries an empty state. *My call:* a
disabled chip would answer "why can't I press this?" with nothing, and one of the
three bets under test is that compare is a place you can always go.

Styling stays neutral — `SELECT_CHIP`, same weight as the filters beside it. It
reports state; a pink fill here would read as a pressed toggle.

### The comparison table

One `CompareTable`, two shells. Both mount through the 4-phase enter/exit
machine, close on Escape and on backdrop press, and keep their content mounted
through the exit animation by holding the last non-empty listing set — the same
pattern `ComparisonView` uses.

```
┌──────────────────────────────────────────────────────┐
│  Compare tickets                      Clear all   ✕  │
├───────────┬────────────┬────────────┬────────────┐   │
│           │ [seatview] │ [seatview] │ [seatview] │   │ ← sticky column heads
│           │ Sec 344 ✕  │ Sec 112 ✕  │ Sec 208 ✕  │   │
│  (pinned) │ Row 4 · 4  │ Row 12 · 2 │ Row 2 · 3  │   │
│           │ $810 ea    │ $455 ea    │ $612 ea    │   │
│           │ 10.0 Fant. │ 8.2 Great  │ 9.1 Excel. │   │
├───────────┼────────────┼────────────┼────────────┤   │
│ Price     │ $810       │ $455       │ $612       │   │
│ Fees      │ $86        │ $48        │ $65        │   │
│ Deal Score│ 10.0       │ 8.2        │ 9.1        │   │
│ View      │ 9.4        │ 6.1        │ 8.0        │   │
│ Sightline │ Clear ✓    │ Obstructed │ Clear ✓    │   │
│ Zone      │ Upper      │ Lower Box  │ Club       │   │
│ Available │ 4 tickets  │ 2 tickets  │ 3 tickets  │   │
│ Together  │ ✓          │ ✓          │ ✓          │   │
│ Delivery  │ Mobile Tr. │ Instant    │ Mobile Tr. │   │
│ Perks     │ Aisle, VIP │ —          │ Food/Drink │   │
├───────────┼────────────┼────────────┼────────────┤   │
│           │ [Checkout] │ [Checkout] │ [Checkout] │   │
│           │ View on map│ View on map│ View on map│   │
└───────────┴────────────┴────────────┴────────────┘   │
             └──── horizontal scroll ────┘
```

- **Pinned left column**: `position: sticky; left: 0`, opaque white, with a right
  border and a shadow that appears only once the body has scrolled — so the pin
  is visible as a pin rather than as a stray rule. 120px desktop, 112px mobile.
- **Listing columns**: fixed width — 200px desktop, 240px mobile — never
  shortened, never shared-down. `scroll-snap-type: x proximity` on the scroller
  and `scroll-snap-align: start` on columns, so a swipe lands on a column edge
  without forcing it.
- **Column heads are sticky to the top** of the scroll area: scrolling the
  attribute rows vertically keeps section/row/price in view, which is the only
  way a long table stays readable.
- **Rows come from `rows.ts`**, a pure `(listing) => CompareRow[]`. Every column
  gets the same ordered row keys, so a value a listing lacks renders an em-dash
  rather than collapsing the row and knocking the columns out of alignment. That
  alignment is the entire feature, and it is what `rows.test.ts` guards.
- Cells are left-aligned text, or a pink check / em-dash for booleans. *My call:*
  the reference uses a green check; green in this prototype already means
  "Lowest Price in Section" (`ListingCard`), so a green check in the table would
  borrow a meaning it does not have. Pink is the accent, and `DESIGN.md`
  principle 2 is that color carries meaning.
- `Zone` reads the buyer-facing label from `model/zones.ts`. Structural polygons
  (996, 998, 1000) resolve to no zone and render an em-dash.
- Each column foots with Checkout (filled pink) and View on map (outline). View
  on map closes the surface and selects that listing, which is what model A's
  `onView` already does via `handleViewFromComparison`.
- `Clear all` in the header empties the comparison; `useComparison` already
  closes the surface when the set empties.
- **Empty state**: the header and a centered line — "Nothing to compare yet. Add
  tickets with Compare on any listing." No dotted placeholder slots; model A's
  tray uses those to show how many more fit, and a table with no columns has
  nothing to show the shape of.

**Desktop modal**: centered, `max-width: 960px`, `max-height: 80dvh`, 8px radius,
over the existing `bg-ink/40` backdrop, scaling and fading in. New
`compare-modal--{phase}` keyframes in `src/styles/index.css` beside the existing
`compare-panel--` and `compare-sheet--` ones; model A's are left alone.

**Mobile sheet**: `height: 92dvh`, top radius only, grab handle, sliding up from
the bottom. Reuses the existing `compare-sheet--{phase}` keyframes.

### The mobile listings drawer

Three detents, named for what the buyer sees:

| Detent | Map | Listings |
|---|---|---|
| `full` | hidden (scrolled off above) | full viewport, vertical list |
| `default` | `35dvh` — today's split | vertical list below |
| `cards` | full-bleed, fills the viewport | a horizontal rail of cards floating over its bottom |

`default` is where model D opens, so it starts identical to model A.

The drawer is a `motion.div` whose `y` is dragged. `detents.ts` holds the pure
part — given a release offset and velocity, which detent wins:

```ts
resolveDetent(current: Detent, offsetY: number, velocityY: number): Detent
```

A flick past a velocity threshold moves one detent in the flick's direction
regardless of distance; otherwise the nearest detent by distance wins. One detent
per gesture — a single drag never skips `default` to go from `full` to `cards`,
because a buyer who overshoots loses the list entirely and has to find their way
back. *My call.*

**Drag starts only from the handle, or from the list when it is already scrolled
to the top and pulled further.** Anywhere else, a vertical gesture scrolls the
list. This is the anti-goal about drag fighting the list, and it is the single
most likely thing to feel broken.

The map does not resize per frame — it is laid out at the detent's height and
`resize()`d once the gesture settles. Resizing a WebGL canvas every frame of a
drag is the obvious way to make this janky.

`prefers-reduced-motion` snaps between detents without the tween, matching how
`src/styles/index.css` already handles the detail underlay.

**The filter chip row stays visible at every detent.** Today it sits in the
listings region below the map; at the `cards` detent that region is gone, so the
row floats over the top of the full-bleed map — which is also where the reference
frame puts it. Losing the filters by collapsing the panel would strand a buyer
who wanted to narrow and then look at the map. *My call.*

### The card rail, and the card that expands in place

At the `cards` detent the vertical list is replaced by `CardRail`: a horizontal,
`scroll-snap-type: x mandatory` rail of cards, each ~88vw with the next card
peeking, horizontally virtualized with `@tanstack/react-virtual`. The rail takes
the same `sortedListings` the panel would have shown, so order, filters and the
model-B-style rank index (not active under D, but the prop path is shared) all
hold.

Scrolling the rail moves the map's selection to the centered card, so the map
pans and the pin highlights — which is what makes the rail worth having over the
map at all.

It must **not** go through `handleSelectFromPanel`. That sets
`viewMode: 'detail'`, and `SeatMapRoot` derives `showDetailOverlay` from
`viewMode === 'detail' && selectedListing`, so routing rail scroll through it
would throw up the full-screen ticket detail on every swipe. The rail calls
`viewState.setSelection` directly instead — selection without a view-mode change.
Card expansion is model D's own state in `useListingsDrawer`, not `viewMode`.

The same trap applies to the pin tap: `handleSelect` also sets
`viewMode: 'detail'` once a listingId resolves. Under model D on mobile the
full-screen overlay is therefore gated on the detent, not on `viewMode` alone.

**A pin tap** under model D on mobile does not open the full-screen detail. It
sets the detent to `cards` and scrolls the rail to that listing. Mechanically:
`useListingsDrawer` watches `viewState.selection.listingId`, and when it changes
from a map interaction while the detent is `default` or `full`, it drops to
`cards`.

**A row tap in the vertical list keeps today's full-screen `TicketDetail` page,
unchanged from model A.** *Daniel's decision.* So mobile model D has two detail
treatments, each reached one way: the full-screen page from a row tap in the
list, and the expanding card from the rail. They carry the same information via
the same `TicketDetail*` sub-components; they differ in chrome (photo with
floating chips vs. header row with sticky bottom bar) and therefore in how
Compare presents itself — a pink chip on the photo in one, an outline button in
the bar in the other.

Which is why the overlay is **gated on the detent, not on `viewMode`**:

```
showDetailOverlay && detailListing && (!isModelD || detent !== 'cards')
```

A pin tap sets `detent = 'cards'`, which suppresses the overlay that
`handleSelect`'s `viewMode: 'detail'` would otherwise raise. A row tap only
happens at `full` or `default`, where the overlay is allowed. Dragging back up
out of `cards` collapses any expanded card first, so the drawer never arrives at
`default` with an expanded card still mounted underneath.

**Tapping a card** expands it in place to ~85dvh: the rail card grows upward, the
rail's other cards fade, and the content becomes ticket detail — reusing
`TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`,
`TicketDetailPerks` and the `DetailSection`/`DetailRow` primitives verbatim, so
the information and its layout match the ticket detail page the other models
show.

Two things are its own:

- A **dedicated header row** — section, row, seats on the left; the ticket
  quantity control on the right — replacing the photo-with-floating-chips header
  `TicketDetailHeader` renders. The seat view stays, above the header row, at the
  rail card's height rather than the detail page's 288px.
- A **sticky bottom bar**: Checkout as the filled pink primary, and Compare
  beside it as an **outline variant of the same button** — same height, same
  radius, pink border and pink label on white. This is model D's add-to-comparison
  affordance, and it is deliberately a button rather than the floating chip model
  A puts on the photo. It carries the same three states A's chip does: `Compare`,
  `Added` once in, and disabled at `MAX_COMPARISON`.

An **X at the top right** collapses the card back into the rail. The rail's
scroll position and the map's selection are preserved across expand and collapse
— collapsing is not a navigation, and landing back at a different card would read
as one.

Expansion and collapse are height/opacity tweens on the same mounted element, not
a cross-fade between two components, so the card is visibly the same card
throughout. That is the pattern the reference frame is named for.

### Desktop under model D

Unchanged from model A, except: the Compare chip is persistent, and
`CompareTableModal` replaces `ComparisonView`. The desktop ticket detail keeps
`TicketDetailHeader`'s floating Compare chip. `TicketDetail` is passed
`showCompare={isModelA || isModelD}` on both platforms, so the full-screen mobile
page keeps the floating chip too.
*My call:* the outline-button treatment is specified for the mobile expanding
card, which is the surface that has a sticky bottom bar; the desktop detail panel
has no such bar and giving it one would be a change to a surface nobody asked to
change.

### Tests

`npm run test` (Vitest) and `npm run typecheck` both pass. New unit tests for the
two pure modules:

- `detents.test.ts` — `resolveDetent` for each (current detent × direction ×
  distance-vs-velocity) case, including the one-detent-per-gesture rule.
- `rows.test.ts` — every column yields the same ordered row keys for any listing,
  including an unmapped listing, a structural-zone listing and a listing with no
  perks. This is the alignment guarantee.

Behaviour reused from model A is already covered by `comparison.test.ts`, which
model D does not change.

Visual verification still matters. Note from `CLAUDE.md`: do not trust a single
full-page headless screenshot diff of the map — the container sits at a
fractional offset and Chrome rounds the WebGL layer inconsistently between runs.
Clip per element, and cross-check state numerically.

### Documentation

- `CLAUDE.md` — the "two comparison models" paragraph becomes three, naming
  model D's table/modal/sheet and the mobile drawer; the file map gains the two
  new directories.
- `PROJECT.md` — model D in the architecture summary.
- `VENUE_MAP_QA_TEST_CASES.md` — cases for the three detents, the pin-tap
  transition, the expand/collapse round trip, and the pinned column under
  horizontal scroll.

## What's left to the builder

- Exact easing curves and durations for the drag settle, the modal scale-in and
  the card expansion. Match what `src/styles/index.css` and the existing `motion`
  call sites already use rather than inventing a new vocabulary.
- Which lucide glyph the Compare chip and the outline Compare button take.
  `Columns3` is what model A uses and is the obvious continuation.
- The velocity threshold and distance midpoints in `detents.ts`. Tune by feel;
  the tests pin the *rules*, not the constants.
- Whether the rail's peek is a fixed px or a vw fraction.
- How the pinned column's scroll shadow is produced (box-shadow on a sticky
  pseudo-element vs. a gradient overlay).
- Whether `CompareTable`'s column heads and foots are separate sticky regions or
  the first and last grid rows.
