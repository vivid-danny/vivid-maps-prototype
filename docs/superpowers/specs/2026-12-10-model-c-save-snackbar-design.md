# Model C save snackbar — design

## Intent and the why

Saving a listing in model C is silent. The bookmark fills in and a count in the
filter row changes, and that is it. The buyer gets no confirmation that the save
landed, and no sign of where it landed. A short toast confirms the save and sits
beside the Compare chip that now holds it.

## Goals

- Feedback on every save path in model C.
- Reads as a page-level alert, not as chrome belonging to the rail or the card.
- Visually adjacent to the Compare chip in the filter row.

## Non-goals

- Changing model B's snackbar, its copy, or its position.
- Changing model C's save controls or the bookmark glyph.
- Feedback on un-save.

## Anti-goals

- A toast that lands under the expanded card's scrim, or over the rail cards.
  Either one makes the confirmation easier to miss than no confirmation at all.

## Constraints

- Model C's save controls are three: `RailCard`'s bookmark, `ExpandingCard`'s
  bookmark, and `TicketDetailHeader`'s chip on the full-screen detail (plus the
  same chip on desktop).
- The bottom of mobile C is always occupied — the drawer at `full`/`default`,
  the floating rail at `cards`, `ExpandingCard`'s Checkout bar when expanded.
- `SaveSnackbar`'s container is `fixed … z-[70]`: above the expanded-card scrim
  (`z-[39]`), the drawer (`z-[40]`) and the full-screen detail (`z-[60]`), below
  the `z-[80]` compare surface. B already hides the toast while the table is
  open for that reason; the same rule holds for C.
- A and `off` raise nothing.

## Approaches

1. **Reuse model B's `SaveSnackbar` + `useSaveSnackbar`.** Both are already
   model-agnostic: `buildSnackbar(savedCount)` is pure, and `SaveSnackbar`'s
   `className` is documented as the caller's, with `bottom-6` only a default.
   C passes a top offset and neither file changes. **Picked.**
2. A C-specific toast component. Buys nothing, costs two save languages to
   maintain, and adds a variable the A/B/C comparison does not need.
3. A top pill mounted inside C's map/drawer region rather than page-level.
   Rejected in conversation: it would sit under the expanded card's scrim, which
   is exactly the save path that most needs confirming.

## The how, as decided

- **Placement:** `top-6` (24px), matching `RAIL_BOTTOM_GAP` — the rail cards'
  distance from the screen edge. Same on desktop and mobile C; desktop C's only
  save control is the detail chip and nothing occupies the top there.
- **Wiring:** one helper in `SeatMapRoot` that calls `notifySaved(comparedCount
  + 1)` on an add that is not at capacity, then `handleToggleCompare`. All three
  C save paths route through it. The existing `isModelB` guard inside
  `handleToggleCompareFromDetail` widens to cover C.
- **Mount condition:** `(isModelB || isModelC) && !comparison.isComparisonOpen`.
- **Copy and action:** identical to B — the first save confirms, the second on
  offers "Compare". Claude's call: C's chip is always present so the action is
  less load-bearing than in B, but keeping the copy identical leaves position as
  the only difference between the two models.
- **Motion:** `.save-snackbar` rises from `translateY(8px)`, wrong for a pill
  entering at the top. A `--top` modifier enters from `-8px` on the same 200ms
  ease-out. `prefers-reduced-motion` already removes the animation.

## Left to the builder

Nothing structural. Tests extend the existing `useSaveSnackbar.test.ts` and
`SeatMapRoot` coverage.
