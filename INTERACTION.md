# Venue Map Interaction Reference

Behavior reference for the current prototype.

This file is meant to align product and engineering on what the map currently does. It is intentionally behavior-first:

- user action
- resulting state change
- visible outcome
- important constraints or edge cases

For row/seat inventory implementation constraints, see [DETAIL_AVAILABILITY.md](./DETAIL_AVAILABILITY.md).

## State Model

### Selection

```ts
interface SelectionState {
  sectionId: string | null;
  rowId: string | null;
  listingId: string | null;
  seatIds: string[];
}
```

Rules:

- only one selection is active at a time
- selecting a child also selects its ancestors
- selecting a parent does not select its children
- clicking the same selected target toggles selection off

### Hover

```ts
interface HoverState {
  listingId: string | null;
  sectionId: string | null;
  rowId: string | null;
}
```

Rules:

- desktop only
- section and row hover are level-specific
- seat hover resolves to listing-level hover

### View Mode

```ts
type ViewMode = 'listings' | 'detail';
```

Rules:

- section and row selection keep the user in `listings`
- listing selection opens `detail`
- backing out of `detail` preserves browsing context

## Map Zoom

### Pinch zoom

User action:

- user pinches or scroll-zooms the map

State result:

- zoom changes continuously
- display mode changes when zoom crosses the configured threshold

Visible result:

- below threshold the map stays in section mode
- above threshold the map switches into the configured zoomed display mode

Notes:

- the prototype currently uses continuous zoom
- there is no special long-press zoom behavior
- there is no double-tap zoom behavior documented in the current prototype

### Section-driven zoom

User action:

- user selects a section

State result:

- section becomes the active selection

Visible result:

- map eases toward that section
- this is a closer section-focused zoom, not an automatic jump straight to a specific row

### Row or listing-driven zoom

User action:

- user selects a row or listing

State result:

- row or listing becomes active

Visible result:

- map eases closer to that row or listing context

### Reset map button

User action:

- user clicks the reset map button

Visible precondition:

- the button is only shown once the current zoom is at or above the row threshold

State result:

- selection clears completely
- hover clears
- view mode returns to `listings`

Visible result:

- map fits back to venue bounds
- display mode drops back to the zoomed-out section state

Important nuance:

- reset is a full reset
- it does not preserve section context

## Pan

### Drag pan

User action:

- user presses / drags the map

Visible result:

- map pans normally

## Section Interaction

### Section select

User action:

- user clicks an available section on the map

State result:

- `selection = { sectionId, rowId: null, listingId: null, seatIds: [] }`

Visible result:

- section becomes selected
- panel filters to that section
- map navigates toward that section

### Section single-select behavior

Rules:

- sections are single-select when interacting directly with the map
- selecting a different section replaces the previous section selection

### Section deselect

User action:

- user clicks the same already-selected section again

State result:

- selection clears

Visible result:

- panel returns to all listings
- section selection visuals clear

### Section click while a row or listing in that section is selected

User action:

- user clicks the parent section while a row or listing in that section is currently selected

State result:

- selection moves up to section-level selection

Visible result:

- this is treated as a level change, not an immediate full deselect

### Unavailable sections

Rules:

- unavailable sections are not selectable
- unavailable sections do not hover

## Row Interaction

### Row select

User action:

- user clicks an available row

State result:

- `selection = { sectionId, rowId, listingId: null, seatIds: [] }`

Visible result:

- row becomes selected
- parent section is implicitly selected
- panel filters to that row

### Row single-select behavior

Rules:

- rows are single-select
- selecting a new row clears the previous row selection
- selecting a row in a different section replaces both the previous row and its parent section context

### Row deselect

User action:

- user clicks the same already-selected row again

State result:

- selection clears

Visible result:

- row selection visuals clear
- panel returns to all listings

### Unavailable rows

Rules:

- unavailable rows remain visible as unavailable
- unavailable rows do not hover
- unavailable rows are not selectable as rows

Fallback click behavior:

- clicking an unavailable row selects the parent section if that section has inventory
- if the parent section is also unavailable, nothing happens

### Row availability visibility

Rules:

- rows without inventory are still shown
- they are not hidden from the map
- they should appear unavailable immediately when detail geometry is shown

## Seat And Listing Interaction

### Seat select from the map

User action:

- user clicks an available seat

State result:

- interaction resolves to listing-level selection
- `selection.sectionId` and `selection.rowId` are set
- `selection.listingId` is resolved from the clicked seat's listing
- `selection.seatIds` becomes the full seat set for that listing

Visible result:

- detail view opens
- map reflects the selected listing

### Connector select

User action:

- user clicks a seat connector

State result:

- selection resolves directly to that connector's listing

Visible result:

- same outcome as selecting the listing from a seat

### Listing card select

User action:

- user clicks a listing card in the panel

State result:

- listing becomes the active selection
- `viewMode = 'detail'`

Visible result:

- ticket detail opens
- on desktop, map navigation follows the selected listing
- on mobile, detail opens as an overlay without desktop-style panel layering

### Listing toggle from detail

User action:

- user clicks the already-open listing again from the panel

State result:

- detail closes

Visible result:

- browsing returns to listings mode
- if the listing came from a zone row, row context is restored
- otherwise section context is preserved

### Unavailable seats

Rules:

- unavailable seats are visible as unavailable
- unavailable seats do not hover
- unavailable seats do not select

## Hover Interaction

### Section hover

User action:

- user hovers an available section on desktop

State result:

- `hoverState = { sectionId, rowId: null, listingId: null }`

Visible result:

- section hover treatment appears
- cursor changes to pointer

### Row hover

User action:

- user hovers an available row on desktop

State result:

- `hoverState = { sectionId, rowId, listingId: null }`

Visible result:

- row hover treatment appears
- cursor changes to pointer
- any prior seat/listing hover state is cleared

### Seat hover

User action:

- user hovers an available seat on desktop

State result:

- hover resolves to that seat's listing
- all seats in that listing are marked hovered together
- connector for that listing is hovered too
- `hoverState = { sectionId, rowId: null, listingId }`

Visible result:

- the whole listing highlights together

### Connector hover

User action:

- user hovers a connector on desktop

State result:

- hover resolves to the connector's listing
- the listing's seats and connector all become hovered

Visible result:

- same visual result as hovering one of the listing's seats

### Hover exit behavior

Rules:

- leaving a section or row clears hover immediately
- leaving a seat or connector uses a short grace window so moving between seats and connectors does not flicker
- mobile disables map hover entirely

### Panel hover

User action:

- user hovers a listing card on desktop

State result:

- `hoverState = { listingId, sectionId, rowId }`

Visible result:

- corresponding listing highlights on the map

Timing note:

- current panel hover propagation is effectively immediate

### Pole position hover

User action:

- user scrolls the listing panel so a new card reaches the top of the visible area

State result:

- `hoverState = { listingId, sectionId, rowId, source: 'pole' }`

Visible result:

- corresponding listing highlights on the map (section, row, or seats depending on display mode)
- the card itself shows hover styling

Platform behavior:

- desktop: pole position fires continuously but yields to explicit pointer hover; when pointer leaves, pole re-asserts
- mobile: pole position is the only source of hover state (pointer hover is disabled)

Timing note:

- pole detection is throttled to one requestAnimationFrame per scroll event

## Pins And Tooltips

The prototype uses pin overlays rather than a single universal tooltip system.

### Pin scope by display mode

Visible behavior:

- section mode shows section-level pins
- row mode shows row-scoped pins
- seats mode shows listing-scoped pins

### Pin quantity behavior

Visible behavior:

- pins are density-limited and decluttered
- not every possible section, row, or listing pin is always shown at once

### Pin interaction

User action:

- user clicks a pin

State result:

- selection resolves according to the current display mode

Visible result:

- section pin click selects the section
- row pin click selects the row
- listing pin click selects the listing and opens detail

### Hover-linked pin behavior

Visible behavior:

- hovered listing context can surface as a hover pin
- selected listing context can surface as a selected pin
- pins are suppressed or replaced when they would conflict with stronger selected/hovered context

## Muting Behavior

### Section selected

Visible result:

- in zoomed-in modes, rows outside the selected section mute
- in seats mode, seats and connectors outside the selected section mute

### Row selected

Visible result:

- selected row gets selected treatment
- sibling available rows mute
- unavailable sibling rows remain unobscured
- rows in other sections mute

### Hover reveal

Visible result:

- hovering a row in another section temporarily reveals that hovered section's row context
- in seats mode, hovered listing seats reveal through the muted overlay

## Detail View

### Open detail

User action:

- user selects a listing from the map or panel

State result:

- `viewMode = 'detail'`

Visible result:

- desktop: detail overlays the panel area
- mobile: detail overlays the full map + panel viewport

### Back from detail

User action:

- user presses Back / closes detail

State result:

- `viewMode = 'listings'`
- `listingId` clears
- section context is preserved

Visible result:

- user returns to the previously scoped browsing state instead of the full list

Zone-row exception:

- if the selected listing came from a zone row, Back returns the user to row-level selection for that zone row

### Panel while detail is open

Visible result:

- panel keeps the broader browsing context in the background
- it does not collapse to only the active listing while detail is open

## Platform Differences

### Desktop

- hover enabled
- listings panel visible beside the map
- detail opens over the panel area

### Mobile

- map hover disabled
- map above panel layout
- detail opens as a full overlay

## Guardrails

- preserve single-select behavior
- preserve ancestor propagation rules
- preserve unavailable-row fallback-to-section behavior
- preserve listing-scoped seat hover
- preserve section context when backing out of detail
- preserve rows-without-inventory visibility as unavailable, not hidden
- preserve immediate row/seat availability when detail geometry appears

## Model B: Detail Sheet And Compare Table

Applies to `/model-b` only; models A, C and off are unchanged.

- Mobile detail is a bottom sheet with two stops, peek (60% of viewport) and expanded (92%). Only the
  handle and header start a drag; content scrolls only at expanded; the map keeps pan and pinch above
  the sheet at peek. A flick (>500px/s) picks the next stop in its direction; a slow release dismisses
  once pulled 120px below peek (`DISMISS_DISTANCE`).
- The page behind the sheet is not dimmed or scaled at peek; it recedes at expanded via `detail-underlay--sheet-expanded`, a CSS transition on the panel duration and easing (no transition under reduced motion). The sheet reports the new stop as it starts to settle, so the recede overlaps its movement; it also reverts as a close begins, and a freshly mounted sheet (another listing) reports peek.
- The map canvas is resized only when the sheet finishes opening or closing, never on a peek/expanded drag.
- The sticky bar (Save / Checkout) counter-translates only across the peek-to-expanded range, so it
  stays at the visible bottom while the sheet is at peek or moving between stops, and rides with the
  sheet while it opens, closes or is dragged below peek.
- Saving: the first save shows a confirmation banner; from the second save it offers Compare.
  Un-saving dismisses it. The banner is not shown while the compare surface is open.
- The compare surface is a centered modal (desktop) or a 92vh sheet (mobile). The label column is pinned
  while listing columns scroll. `Clear all` empties the saved set and closes the surface.
- Saved listings are not removed when filters exclude them; they stay as table columns.
- Choosing a column's listing closes the compare surface and opens that listing's detail.

## Model C: Save Confirmation

- Saving raises model B's snackbar (`showsSaveSnackbar` carries which models do, and
  `saveFeedbackForToggle` what each toggle does to it): the first save confirms, from the second it
  offers Compare, and it is suppressed while the compare table is open. Same copy and timing as
  model B. **Every banner carries the same message and the same Compare action**, the first save
  included — "Saved Section 348 for comparison!", one line, with the button at the right edge.
  The message truncates rather than wrapping, and a listing with no section label reads
  "Saved for comparison!".
- A save raised while the previous banner is still animating out overlaps it: both sit in one
  grid cell rather than sharing a row, so the copy never re-wraps mid-exit.
- The banner runs **edge to edge at the top**, 8px clear of the top, left and right edges — not
  a centred pill at the bottom. Model C's bottom edge is always occupied: the drawer at
  `full`/`default`, the floating rail at `cards`, the expanded card's Checkout bar. At the top it
  covers the event header on mobile and the site header on desktop, above the filter row rather
  than inside it, so it reads as a page-level alert. The action sits at the far right edge.
- Un-saving dismisses a banner still standing rather than leaving it; an add refused because the
  comparison is already at `MAX_COMPARISON` raises nothing; and opening the compare surface
  dismisses the banner, so closing it again does not replay the entrance.
- The banner has no close button. It auto-dismisses after 3s (`SNACKBAR_DISMISS_MS`), animating
  out along the reverse of its entrance — 200ms, 8px of travel back toward the edge it came from.
  Under reduced motion it fades without travel. The `role="status"` region stays mounted and empty
  between saves.
- It is page-level (`z-[70]`), not inside model C's map/drawer region, so a save from the expanded
  card is not dimmed by that card's own `z-[39]` scrim.
- Entering at the top, it descends into place (`save-snackbar--top`) rather than rising; rising at
  the top edge reads as the toast leaving.
- All three save controls behave identically — the rail card's bookmark, the expanded card's
  bookmark, and the full-screen detail's chip.
