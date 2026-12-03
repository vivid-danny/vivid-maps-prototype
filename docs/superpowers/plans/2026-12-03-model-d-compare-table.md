# Model D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third comparison prototype at `/model-d` — a horizontally
scrolling compare table with a pinned label column (desktop modal, mobile sheet),
a persistent Compare chip, and a mobile listings panel that drags between three
detents with cards that expand in place.

**Architecture:** Fork the surfaces, branch inside the shared `SeatMapRoot`.
`ComparisonModel` gains `'d'`; new components live in two new directories; the
venue map, filters, listing model and `useComparison` are reused untouched so
model A stays byte-identical and the variants stay comparable.

**Tech Stack:** React 19, TypeScript, Vite 6, Tailwind 4, MapLibre GL 5, `motion`,
`@tanstack/react-virtual`, Vitest.

**Spec:** [`docs/superpowers/specs/2026-12-02-model-d-compare-table-design.md`](../specs/2026-12-02-model-d-compare-table-design.md)

## Global Constraints

- `npm install` after every branch switch. A missing dep surfaces as
  `[vite] Rollup failed to resolve import "motion/react"` from a source file.
- `npm run test` and `npm run typecheck` must pass at every commit. There is no
  lint script.
- Component tests use `renderToStaticMarkup` from `react-dom/server` (see
  `src/app/components/listingCopy.test.tsx`). There is no `@testing-library`.
- `MAX_COMPARISON` stays **5**, shared with model A. Do not change it.
- Model A, model B and off must be behaviourally unchanged. Do not edit
  `ComparisonView.tsx`, `ComparisonCard.tsx` or `PriceFacts.tsx`.
- The live model comes from the pathname only — never `SeatMapConfig`, never
  localStorage.
- Imports come from `motion/react`, not `framer-motion`.
- Transparent colors are `rgba(4,9,44,0)`, never `rgba(0,0,0,0)`.
- Overlay enter/exit uses the 4-phase `closed | entering | open | exiting`
  machine with CSS classes in `src/styles/index.css`.
- `useLayoutMode` splits mobile/desktop at `max-width: 800px`.
- Hover is disabled on mobile (`disableHover={isMobile}`).
- A separate agent is adding **model C**. Keep edits to `ComparisonModel`,
  `ROUTES`, `PATH_BY_COMPARISON_MODEL`, `COMPARISON_MODELS`,
  `COMPARISON_MODEL_LABELS` and `FilterChips` purely additive.
- Do not commit on the user's behalf beyond the per-task commits this plan
  specifies, and never push or open a PR.

## Review Focus

Five things the spec implies that no task's happy path exercises. Each gets a
test in the task that owns the code.

1. **A filter change empties the comparison while the table is open.**
   `useComparison` reconciles against the quantity-filtered set and closes the
   surface at zero; the table must survive the frame where `listings` is `[]`
   without rendering `$0` or a bare header. → Task 5.
2. **A rowless / unmapped listing in a column and in the expanding card header.**
   `rowNumber === null` must read "Section 214" with no "Row null". → Tasks 2, 10.
3. **A structural section (996, 998, 1000) has no zone.** The Zone row must read
   an em-dash, never "undefined". → Task 2.
4. **The quantity filter exceeds `listing.quantityAvailable`.** The expanding
   card's quantity control must clamp, as `TicketDetailCheckout` does. → Task 10.
5. **Zero listings at the `cards` detent.** Filters can empty the rail; it must
   still offer a way back up rather than a blank strip over the map. → Task 9.

---

## File Structure

**Create:**
- `src/app/seatMap/compareTable/rows.ts` — pure `Listing → CompareRow[]`
- `src/app/seatMap/compareTable/rows.test.ts`
- `src/app/seatMap/compareTable/CompareTable.tsx` — the grid
- `src/app/seatMap/compareTable/CompareTable.test.tsx`
- `src/app/seatMap/compareTable/CompareTableModal.tsx` — desktop shell
- `src/app/seatMap/compareTable/CompareTableSheet.tsx` — mobile shell
- `src/app/seatMap/compareTable/CompareTableSurface.test.tsx`
- `src/app/seatMap/modelD/detents.ts` — pure detent arithmetic
- `src/app/seatMap/modelD/detents.test.ts`
- `src/app/seatMap/modelD/useListingsDrawer.ts` — detent + expansion state
- `src/app/seatMap/modelD/CardRail.tsx`
- `src/app/seatMap/modelD/CardRail.test.tsx`
- `src/app/seatMap/modelD/ExpandingCard.tsx`
- `src/app/seatMap/modelD/ExpandingCard.test.tsx`
- `src/app/seatMap/modelD/ListingsDrawer.tsx`

**Modify:**
- `src/app/seatMap/decisionTree/types.ts` — `ComparisonModel` gains `'d'`
- `src/app/routes.ts` — `/model-d`
- `src/app/routes.test.ts`
- `src/app/seatMap/components/PrototypeControls.tsx:25-31`
- `src/app/seatMap/behavior/comparison.ts` — `showsCompareChip`
- `src/app/seatMap/behavior/comparison.test.ts`
- `src/app/components/chrome/FilterChips.tsx:132,143-155`
- `src/app/seatMap/components/SeatMapRoot.tsx`
- `src/styles/index.css` — `compare-modal--*` keyframes
- `CLAUDE.md`, `PROJECT.md`, `VENUE_MAP_QA_TEST_CASES.md`

---

### Task 1: Route model D

**Files:**
- Modify: `src/app/seatMap/decisionTree/types.ts:4`
- Modify: `src/app/routes.ts:26-35`
- Modify: `src/app/seatMap/components/PrototypeControls.tsx:25-31`
- Test: `src/app/routes.test.ts`

**Interfaces:**
- Produces: `ComparisonModel` includes `'d'`; `resolveRoute('/model-d', '')` returns
  `{ prototype: 'seatMap', comparisonModel: 'd' }`; `PATH_BY_COMPARISON_MODEL.d === '/model-d'`.

- [ ] **Step 1: Write the failing test** — add `['/model-d', 'd']` to the existing
  `it.each` table in `src/app/routes.test.ts`.

```ts
  it.each([
    ['/model-a', 'a'],
    ['/model-b', 'b'],
    ['/model-d', 'd'],
    ['/off', 'off'],
  ] as const)('maps %s to comparison model %s', (pathname, model) => {
    expect(resolveRoute(pathname, '')).toEqual({ prototype: 'seatMap', comparisonModel: model });
  });
```

  The existing `round-trips every model through its own path` test covers the
  reverse direction once the map gains its entry.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/routes.test.ts`
Expected: FAIL — `/model-d` resolves to `comparisonModel: 'a'` via the fall-through.

- [ ] **Step 3: Add the member, the route and the toggle entry**

In `types.ts`, `ComparisonModel` becomes `'a' | 'b' | 'd' | 'off'`. In `routes.ts`,
add `'/model-d': { prototype: 'seatMap', comparisonModel: 'd' }` to `ROUTES` and
`d: '/model-d'` to `PATH_BY_COMPARISON_MODEL`. In `PrototypeControls.tsx`, add
`'d'` to `COMPARISON_MODELS` (order: `['off', 'a', 'b', 'd']`) and
`d: 'Model D'` to `COMPARISON_MODEL_LABELS`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: PASS. `typecheck` surfaces every `Record<ComparisonModel, …>` that now
needs a `d` entry — add them; do not widen any to `Partial`.

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/decisionTree/types.ts src/app/routes.ts src/app/routes.test.ts src/app/seatMap/components/PrototypeControls.tsx
git commit -m "feat: route model D at /model-d"
```

---

### Task 2: Compare table rows

The alignment guarantee: every column renders the same ordered row keys, so a
value a listing lacks becomes an em-dash rather than a missing row that knocks
the columns out of register.

**Files:**
- Create: `src/app/seatMap/compareTable/rows.ts`
- Test: `src/app/seatMap/compareTable/rows.test.ts`

**Interfaces:**
- Consumes: `Listing` from `../model/types`; `formatPrice`, `PERK_LABELS` from
  `../behavior/utils`; `getZone` from `../model/zones`.
- Produces:

```ts
export const COMPARE_ROW_KEYS = [
  'price', 'fees', 'dealScore', 'viewScore', 'sightline',
  'zone', 'available', 'together', 'delivery', 'perks',
] as const;
export type CompareRowKey = (typeof COMPARE_ROW_KEYS)[number];
export type CompareRowValue =
  | { kind: 'text'; text: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'absent' };
export interface CompareRow { key: CompareRowKey; label: string; value: CompareRowValue }
export const COMPARE_ROW_LABELS: Record<CompareRowKey, string>;
export function compareRows(listing: Listing): CompareRow[];
```

- [ ] **Step 1: Write the failing test**

Copy the `createListing(overrides)` factory from
`src/app/components/listingCopy.test.tsx` into the new test file.

```ts
describe('compareRows', () => {
  it('returns every row key, in order, for any listing', () => {
    expect(compareRows(createListing()).map((r) => r.key)).toEqual([...COMPARE_ROW_KEYS]);
  });

  it('returns the same ordered keys for a listing missing everything optional', () => {
    const bare = createListing({
      rowNumber: null, rowId: null, perks: [], sectionId: '996', sectionLabel: '996',
      quantityAvailable: 1, isSectionUnmapped: true,
    });
    expect(compareRows(bare).map((r) => r.key)).toEqual([...COMPARE_ROW_KEYS]);
  });

  it('reads an absent zone for a structural section rather than "undefined"', () => {
    const row = compareRows(createListing({ sectionId: '996' })).find((r) => r.key === 'zone');
    expect(row!.value).toEqual({ kind: 'absent' });
  });

  it('names the buyer-facing zone label', () => {
    const row = compareRows(createListing({ sectionId: '214' })).find((r) => r.key === 'zone');
    expect(row!.value).toEqual({ kind: 'text', text: 'Club Reserved' });
  });

  it('reads no perks as absent, and names them otherwise', () => {
    const none = compareRows(createListing({ perks: [] })).find((r) => r.key === 'perks');
    expect(none!.value).toEqual({ kind: 'absent' });
    const some = compareRows(createListing({ perks: ['aisle', 'vip'] })).find((r) => r.key === 'perks');
    expect(some!.value).toEqual({ kind: 'text', text: 'Aisle, VIP' });
  });

  it('formats price and fees per ticket in dollars', () => {
    const rows = compareRows(createListing({ price: 81000, feePerTicket: 8600 }));
    expect(rows.find((r) => r.key === 'price')!.value).toEqual({ kind: 'text', text: '$810' });
    expect(rows.find((r) => r.key === 'fees')!.value).toEqual({ kind: 'text', text: '$86' });
  });

  it('reads scores to one decimal', () => {
    const rows = compareRows(createListing({ dealScore: 10, viewScore: 9.4 }));
    expect(rows.find((r) => r.key === 'dealScore')!.value).toEqual({ kind: 'text', text: '10.0' });
    expect(rows.find((r) => r.key === 'viewScore')!.value).toEqual({ kind: 'text', text: '9.4' });
  });

  it('names the sightline rather than scoring it', () => {
    const clear = compareRows(createListing({ isObstructed: false })).find((r) => r.key === 'sightline');
    expect(clear!.value).toEqual({ kind: 'text', text: 'Clear' });
    const blocked = compareRows(createListing({ isObstructed: true })).find((r) => r.key === 'sightline');
    expect(blocked!.value).toEqual({ kind: 'text', text: 'Obstructed' });
  });

  it('reads "together" as a boolean, false for a single ticket', () => {
    expect(compareRows(createListing({ quantityAvailable: 1 })).find((r) => r.key === 'together')!.value)
      .toEqual({ kind: 'bool', value: false });
    expect(compareRows(createListing({ quantityAvailable: 3 })).find((r) => r.key === 'together')!.value)
      .toEqual({ kind: 'bool', value: true });
  });

  it('pluralizes the available count', () => {
    expect(compareRows(createListing({ quantityAvailable: 1 })).find((r) => r.key === 'available')!.value)
      .toEqual({ kind: 'text', text: '1 ticket' });
    expect(compareRows(createListing({ quantityAvailable: 4 })).find((r) => r.key === 'available')!.value)
      .toEqual({ kind: 'text', text: '4 tickets' });
  });

  it('names the delivery method from the listing', () => {
    expect(compareRows(createListing()).find((r) => r.key === 'delivery')!.value)
      .toEqual({ kind: 'text', text: 'Mobile Transfer' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/compareTable/rows.test.ts`
Expected: FAIL — cannot resolve `./rows`.

- [ ] **Step 3: Implement `rows.ts`**

`COMPARE_ROW_LABELS` are the buyer-facing labels for the pinned column:
`Price`, `Fees`, `Deal Score`, `View Score`, `Sightline`, `Zone`, `Available`,
`Together`, `Delivery`, `Perks`. `compareRows` maps `COMPARE_ROW_KEYS` in order,
so the ordering guarantee is structural rather than maintained by hand.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/compareTable/rows.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/
git commit -m "feat: compare table row model"
```

---

### Task 3: Detent arithmetic

**Files:**
- Create: `src/app/seatMap/modelD/detents.ts`
- Test: `src/app/seatMap/modelD/detents.test.ts`

**Interfaces:**
- Produces:

```ts
export type Detent = 'full' | 'default' | 'cards';
export const DETENT_ORDER: readonly Detent[]; // ['full', 'default', 'cards']
export const FLICK_VELOCITY: number;   // px/s
export const DRAG_DISTANCE: number;    // px
export function resolveDetent(current: Detent, offsetY: number, velocityY: number): Detent;
export function detentAfterMapSelection(current: Detent): Detent;
```

Positive `offsetY` and `velocityY` are downward, toward `cards` — matching
`motion`'s drag axis.

- [ ] **Step 1: Write the failing test**

```ts
describe('resolveDetent', () => {
  it('stays put for a short, slow drag', () => {
    expect(resolveDetent('default', 10, 0)).toBe('default');
    expect(resolveDetent('default', -10, 0)).toBe('default');
  });

  it('moves one detent down for a drag past the distance threshold', () => {
    expect(resolveDetent('full', DRAG_DISTANCE, 0)).toBe('default');
    expect(resolveDetent('default', DRAG_DISTANCE, 0)).toBe('cards');
  });

  it('moves one detent up for an upward drag past the threshold', () => {
    expect(resolveDetent('cards', -DRAG_DISTANCE, 0)).toBe('default');
    expect(resolveDetent('default', -DRAG_DISTANCE, 0)).toBe('full');
  });

  it('lets a flick move a detent even when the drag was short', () => {
    expect(resolveDetent('default', 4, FLICK_VELOCITY)).toBe('cards');
    expect(resolveDetent('default', -4, -FLICK_VELOCITY)).toBe('full');
  });

  it('follows the flick when the flick and the drag disagree', () => {
    expect(resolveDetent('default', -DRAG_DISTANCE, FLICK_VELOCITY)).toBe('cards');
  });

  it('never moves more than one detent in a single gesture', () => {
    expect(resolveDetent('full', DRAG_DISTANCE * 10, FLICK_VELOCITY * 10)).toBe('default');
    expect(resolveDetent('cards', -DRAG_DISTANCE * 10, -FLICK_VELOCITY * 10)).toBe('default');
  });

  it('clamps at both ends', () => {
    expect(resolveDetent('full', -DRAG_DISTANCE, -FLICK_VELOCITY)).toBe('full');
    expect(resolveDetent('cards', DRAG_DISTANCE, FLICK_VELOCITY)).toBe('cards');
  });
});

describe('detentAfterMapSelection', () => {
  it('drops to the card rail from anywhere', () => {
    expect(detentAfterMapSelection('full')).toBe('cards');
    expect(detentAfterMapSelection('default')).toBe('cards');
    expect(detentAfterMapSelection('cards')).toBe('cards');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/modelD/detents.test.ts`
Expected: FAIL — cannot resolve `./detents`.

- [ ] **Step 3: Implement `detents.ts`**

`FLICK_VELOCITY = 500`, `DRAG_DISTANCE = 96` — tune by feel later; the tests pin
the rules, not the constants. Velocity is checked before distance so a flick wins
a disagreement.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/modelD/detents.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/modelD/
git commit -m "feat: drawer detent arithmetic"
```

---

### Task 4: The compare table grid

**Files:**
- Create: `src/app/seatMap/compareTable/CompareTable.tsx`
- Test: `src/app/seatMap/compareTable/CompareTable.test.tsx`

**Interfaces:**
- Consumes: `compareRows`, `COMPARE_ROW_KEYS`, `COMPARE_ROW_LABELS` (Task 2);
  `DealScorePill` from `../../components/listingRow/DealScorePill`.
- Produces:

```ts
export interface CompareTableProps {
  listings: Listing[];
  zoneColorBySectionId: Map<string, string>;
  layoutMode: LayoutMode;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}
export function CompareTable(props: CompareTableProps): JSX.Element;
```

Layout, per the spec: pinned label column `position: sticky; left: 0`, 120px
desktop / 112px mobile, opaque white, right border. Listing columns fixed at
200px desktop / 240px mobile, `shrink-0`, never truncated. Scroller carries
`scroll-snap-type: x proximity`; columns carry `scroll-snap-align: start`.
Column heads are sticky to the top of the scroll area and hold the seat-view
thumbnail, `Section {label}`, the meta line, the price, a `DealScorePill` and a
remove button. Each column foots with Checkout (filled pink `#CE3197`) and
View on map (outline). A `bool` value renders a pink check or an em-dash; an
`absent` value renders an em-dash.

- [ ] **Step 1: Write the failing test**

```ts
describe('CompareTable', () => {
  it('renders one label cell per row key, once', () => {
    const markup = renderToStaticMarkup(<CompareTable {...baseProps([createListing()])} />);
    for (const label of Object.values(COMPARE_ROW_LABELS)) {
      expect(markup.split(label).length - 1).toBe(1);
    }
  });

  it('renders the same number of value cells for every column', () => {
    const markup = renderToStaticMarkup(
      <CompareTable {...baseProps([createListing({ listingId: 'a' }), createListing({ listingId: 'b', perks: [], sectionId: '996' })])} />,
    );
    expect(markup.split('data-compare-cell').length - 1).toBe(COMPARE_ROW_KEYS.length * 2);
  });

  it('renders an em-dash for an absent value rather than an empty cell', () => {
    const markup = renderToStaticMarkup(<CompareTable {...baseProps([createListing({ perks: [], sectionId: '996' })])} />);
    expect(markup).toContain('—');
    expect(markup).not.toContain('undefined');
  });

  it('names the section without a row when the listing is rowless', () => {
    const markup = renderToStaticMarkup(<CompareTable {...baseProps([createListing({ rowNumber: null, isSectionUnmapped: true })])} />);
    expect(markup).toContain('Section 214');
    expect(markup).not.toContain('Row null');
  });

  it('offers checkout and view-on-map per column', () => {
    const markup = renderToStaticMarkup(<CompareTable {...baseProps([createListing({ listingId: 'a' }), createListing({ listingId: 'b' })])} />);
    expect(markup.split('Checkout').length - 1).toBe(2);
    expect(markup.split('View on map').length - 1).toBe(2);
  });
});
```

`baseProps(listings)` is a local helper supplying an empty
`zoneColorBySectionId`, `layoutMode: 'desktop'` and no-op callbacks. Each value
cell carries a `data-compare-cell` attribute so the alignment assertion can
count them.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/compareTable/CompareTable.test.tsx`
Expected: FAIL — cannot resolve `./CompareTable`.

- [ ] **Step 3: Implement `CompareTable.tsx`**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/compareTable/CompareTable.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/
git commit -m "feat: compare table grid with pinned label column"
```

---

### Task 5: Modal and sheet shells

**Files:**
- Create: `src/app/seatMap/compareTable/CompareTableModal.tsx`
- Create: `src/app/seatMap/compareTable/CompareTableSheet.tsx`
- Create: `src/app/seatMap/compareTable/CompareTableSurface.test.tsx`
- Modify: `src/styles/index.css`

**Interfaces:**
- Consumes: `CompareTable` (Task 4).
- Produces: both components take

```ts
interface CompareTableSurfaceProps {
  isOpen: boolean;
  listings: Listing[];
  zoneColorBySectionId: Map<string, string>;
  layoutMode: LayoutMode;
  onClose: () => void;
  onClearAll: () => void;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}
```

Both mount through the 4-phase machine, close on Escape and on backdrop press,
and hold the last non-empty listing set in a ref so content survives the exit
animation — the pattern in `ComparisonView.tsx:46-77`. Header: "Compare tickets",
"Clear all", an X. Modal: centered, `max-width: 960px`, `max-height: 80dvh`, 8px
radius, over `bg-ink/40`, using new `compare-modal--{phase}` keyframes added
beside the existing `compare-panel--` / `compare-sheet--` ones. Sheet:
`height: 92dvh`, top radius, grab handle, reusing `compare-sheet--{phase}`.

- [ ] **Step 1: Write the failing test**

```ts
describe('compare table surfaces', () => {
  it.each([
    ['modal', CompareTableModal, 'desktop'],
    ['sheet', CompareTableSheet, 'mobile'],
  ] as const)('renders nothing while closed (%s)', (_name, Surface, layoutMode) => {
    expect(renderToStaticMarkup(<Surface {...surfaceProps([createListing()], { isOpen: false, layoutMode })} />)).toBe('');
  });

  it.each([
    ['modal', CompareTableModal, 'desktop'],
    ['sheet', CompareTableSheet, 'mobile'],
  ] as const)('carries the header controls when open (%s)', (_name, Surface, layoutMode) => {
    const markup = renderToStaticMarkup(<Surface {...surfaceProps([createListing()], { isOpen: true, layoutMode })} />);
    expect(markup).toContain('Compare tickets');
    expect(markup).toContain('Clear all');
  });

  it.each([
    ['modal', CompareTableModal, 'desktop'],
    ['sheet', CompareTableSheet, 'mobile'],
  ] as const)('invites the buyer to add tickets when the set is empty (%s)', (_name, Surface, layoutMode) => {
    const markup = renderToStaticMarkup(<Surface {...surfaceProps([], { isOpen: true, layoutMode })} />);
    expect(markup).toContain('Nothing to compare yet');
    expect(markup).not.toContain('$0');
  });
});
```

The empty-set case is Review Focus 1: a filter change can empty the comparison
while the surface is open.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/compareTable/CompareTableSurface.test.tsx`
Expected: FAIL — cannot resolve `./CompareTableModal`.

- [ ] **Step 3: Implement both shells and the `compare-modal--*` keyframes**

Empty-state copy, exactly: `Nothing to compare yet. Add tickets with Compare on
any listing.` No placeholder slots — model A's tray uses those to show how many
more fit, and a table with no columns has no shape to show.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/compareTable/CompareTableSurface.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/ src/styles/index.css
git commit -m "feat: compare table modal and sheet shells"
```

---

### Task 6: Persistent Compare chip

**Files:**
- Modify: `src/app/seatMap/behavior/comparison.ts`
- Modify: `src/app/seatMap/behavior/comparison.test.ts`
- Modify: `src/app/components/chrome/FilterChips.tsx:132,143-155`

**Interfaces:**
- Produces: `export function showsCompareChip(model: ComparisonModel, comparedCount: number): boolean`
  in `behavior/comparison.ts`.

The chip's label reuses `resolveChipLabel('Compare', comparedCount)` from
`FilterDropdown.tsx` — it already renders `Compare` / `Compare (2)`. Do not add a
second label helper.

- [ ] **Step 1: Write the failing test** — append to `comparison.test.ts`

```ts
describe('showsCompareChip', () => {
  it('hides model A\'s chip until something is in the tray', () => {
    expect(showsCompareChip('a', 0)).toBe(false);
    expect(showsCompareChip('a', 1)).toBe(true);
  });

  it('always shows model D\'s chip — compare is a place you can always go', () => {
    expect(showsCompareChip('d', 0)).toBe(true);
    expect(showsCompareChip('d', 3)).toBe(true);
  });

  it('shows no chip under model B or off', () => {
    for (const model of ['b', 'off'] as const) {
      expect(showsCompareChip(model, 0)).toBe(false);
      expect(showsCompareChip(model, 2)).toBe(false);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/behavior/comparison.test.ts`
Expected: FAIL — `showsCompareChip` is not exported.

- [ ] **Step 3: Implement `showsCompareChip`, and use it in `FilterChips`**

`FilterChips.tsx:132` becomes
`const showCompare = !!onOpenComparison && showsCompareChip(comparisonModel, comparedCount);`.
The chip body gains the label — `<Columns3 />` then
`resolveChipLabel('Compare', comparedCount)` — keeping `SELECT_CHIP` and its
neutral weight. Its `aria-label` reads `Compare tickets` at zero and
`Compare ${comparedCount} listing(s)` above. Slot is unchanged: after the filter
controls on desktop (line 233), last on mobile (line 321).

- [ ] **Step 4: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/behavior/comparison.ts src/app/seatMap/behavior/comparison.test.ts src/app/components/chrome/FilterChips.tsx
git commit -m "feat: persistent compare chip under model D"
```

---

### Task 7: Wire the compare surface into SeatMapRoot

**Files:**
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx:47-49,765-775`

**Interfaces:**
- Consumes: `CompareTableModal`, `CompareTableSheet` (Task 5); `useComparison`
  unchanged.

- [ ] **Step 1: Add `isModelD` and render the surface**

Add `const isModelD = comparisonModel === 'd';` beside the existing `isModelA`
(line 49). Beside the existing `<ComparisonView>` block (lines 765-775) — which
keeps its `isOpen={isModelA && comparison.isComparisonOpen}` gate untouched —
render model D's surface, picking the shell by `layoutMode`:

```tsx
{isModelD && (isMobile ? <CompareTableSheet … /> : <CompareTableModal … />)}
```

`onClearAll` is `comparison.clearComparison`; `onRemove` is
`comparison.handleRemoveFromComparison`; `onView` is `handleViewFromComparison`.
Pass `showCompare={isModelA || isModelD}` to both `TicketDetail` call sites
(lines ~503 and ~692) so the floating chip appears under model D too.

- [ ] **Step 2: Verify the build and the existing suite**

Run: `npm run test && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 3: Verify by hand at `/model-d` on desktop**

Load `/model-d`. The Compare chip reads "Compare" and opens an empty modal.
Open a listing, press Compare on the photo, reopen: one column, correctly
aligned. Confirm `/model-a` still opens model A's right-hand panel.

- [ ] **Step 4: Commit**

```bash
git add src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "feat: open the compare table from model D"
```

---

### Task 8: Drawer state

**Files:**
- Create: `src/app/seatMap/modelD/useListingsDrawer.ts`

**Interfaces:**
- Consumes: `Detent`, `resolveDetent`, `detentAfterMapSelection` (Task 3).
- Produces:

```ts
export interface ListingsDrawerState {
  detent: Detent;
  expandedListingId: string | null;
  setDetent: (detent: Detent) => void;
  settleDrag: (offsetY: number, velocityY: number) => void;
  expand: (listingId: string) => void;
  collapse: () => void;
}
export function useListingsDrawer(args: {
  enabled: boolean;
  selectedListingId: string | null;
  isMapOriginatedSelection: boolean;
}): ListingsDrawerState;
```

Behaviour the hook owns, all of it already pinned by Task 3's pure functions:
`settleDrag` applies `resolveDetent`; a change in `selectedListingId` while
`isMapOriginatedSelection` drops the detent via `detentAfterMapSelection`;
leaving the `cards` detent calls `collapse` first, so the drawer never arrives at
`default` with an expanded card mounted underneath.

- [ ] **Step 1: Implement the hook**

No test of its own — its rules are Task 3's, already covered, and the rest is
`useState` plumbing a test would only restate. It is exercised end-to-end in
Task 12.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/app/seatMap/modelD/useListingsDrawer.ts
git commit -m "feat: listings drawer state"
```

---

### Task 9: The card rail

**Files:**
- Create: `src/app/seatMap/modelD/CardRail.tsx`
- Test: `src/app/seatMap/modelD/CardRail.test.tsx`

**Interfaces:**
- Produces:

```ts
export interface CardRailProps {
  listings: Listing[];
  zoneColorBySectionId: Map<string, string>;
  selectedListingId: string | null;
  onCenterListing: (listing: Listing) => void;
  onExpand: (listingId: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onRaiseDrawer: () => void;
}
export function CardRail(props: CardRailProps): JSX.Element;
```

A horizontal `scroll-snap-type: x mandatory` rail, cards ~88vw with the next one
peeking, horizontally virtualized with `useVirtualizer({ horizontal: true })` —
the filtered set runs to hundreds of listings. Each card is a `ListingCard` with
`disableHover`. Scrolling fires `onCenterListing` for the centered card; tapping
fires `onExpand`.

`onCenterListing` must **not** be `handleSelectFromPanel` — see Task 12.

- [ ] **Step 1: Write the failing test**

```ts
describe('CardRail', () => {
  it('offers a way back up when filters have emptied the rail', () => {
    const markup = renderToStaticMarkup(<CardRail {...railProps([])} hasActiveFilters onClearFilters={() => {}} />);
    expect(markup).toContain('No tickets match these filters');
    expect(markup).toContain('Clear filters');
  });

  it('offers the list when the rail is empty for any other reason', () => {
    const markup = renderToStaticMarkup(<CardRail {...railProps([])} hasActiveFilters={false} />);
    expect(markup).toContain('Back to list');
  });
});
```

This is Review Focus 5: a blank strip over the map with no way out is the
failure mode.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/modelD/CardRail.test.tsx`
Expected: FAIL — cannot resolve `./CardRail`.

- [ ] **Step 3: Implement `CardRail.tsx`**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/modelD/CardRail.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/modelD/
git commit -m "feat: swipeable card rail"
```

---

### Task 10: The card that expands in place

**Files:**
- Create: `src/app/seatMap/modelD/ExpandingCard.tsx`
- Test: `src/app/seatMap/modelD/ExpandingCard.test.tsx`

**Interfaces:**
- Consumes: `TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`,
  `TicketDetailPerks`, `DetailSection`/`DetailRow` — all reused verbatim.
- Produces:

```ts
export interface ExpandingCardProps {
  listing: Listing;
  eventInfo: EventInfo;
  initialQuantity: number;
  isCompared: boolean;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  onCollapse: () => void;
  onSeeAllInSection?: () => void;
}
export function ExpandingCard(props: ExpandingCardProps): JSX.Element;
```

~85dvh. Seat view at the rail card's height, then a **dedicated header row** —
section, row and seats on the left, the ticket quantity control on the right —
in place of `TicketDetailHeader`'s photo-with-floating-chips. Then the reused
detail sections. Then a **sticky bottom bar**: Checkout as the filled pink
primary and Compare beside it as an outline variant of the same button — same
height (48px), same radius, pink border, pink label on white. The Compare button
carries three states: `Compare`, `Added` once in, disabled at `MAX_COMPARISON`.
An X at the top right fires `onCollapse`.

Height and opacity tween on one mounted element — not a cross-fade between two
components — so it is visibly the same card throughout.

- [ ] **Step 1: Write the failing test**

```ts
describe('ExpandingCard', () => {
  it('names the section without a row when the listing is rowless', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing({ rowNumber: null, isSectionUnmapped: true }))} />);
    expect(markup).toContain('Section 214');
    expect(markup).not.toContain('Row null');
  });

  it('clamps the quantity control to what the listing actually has', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing({ quantityAvailable: 2 }))} initialQuantity={6} />);
    expect(markup).toContain('2 tickets');
    expect(markup).not.toContain('6 tickets');
  });

  it('offers checkout and an outline compare in the sticky bar', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing())} />);
    expect(markup).toContain('Checkout');
    expect(markup).toContain('Compare');
  });

  it('reads "Added" once the listing is in the comparison', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing())} isCompared />);
    expect(markup).toContain('Added');
  });

  it('disables compare at capacity', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing())} isComparisonFull isCompared={false} />);
    expect(markup).toContain('disabled');
  });
});
```

Rowless copy is Review Focus 2; the quantity clamp is Review Focus 4.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/seatMap/modelD/ExpandingCard.test.tsx`
Expected: FAIL — cannot resolve `./ExpandingCard`.

- [ ] **Step 3: Implement `ExpandingCard.tsx`**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/seatMap/modelD/ExpandingCard.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/modelD/
git commit -m "feat: listing card that expands into ticket detail in place"
```

---

### Task 11: The draggable drawer

**Files:**
- Create: `src/app/seatMap/modelD/ListingsDrawer.tsx`

**Interfaces:**
- Consumes: `useListingsDrawer` (Task 8), `CardRail` (Task 9), `ExpandingCard`
  (Task 10), `ListingsPanel`, `FilterChips`.
- Produces:

```ts
export interface ListingsDrawerProps {
  drawer: ListingsDrawerState;
  listingsPanel: React.ReactNode;  // the vertical list, composed by the caller
  filterChips: React.ReactNode;    // floats over the map at the `cards` detent
  rail: React.ReactNode;
  expanded: React.ReactNode | null;
}
export function ListingsDrawer(props: ListingsDrawerProps): JSX.Element;
```

A `motion.div` dragged on `y`, calling `drawer.settleDrag(info.offset.y, info.velocity.y)`
on `onDragEnd`. Detent heights: `full` = full viewport, `default` = viewport
minus `35dvh` (today's `MOBILE_MAP_HEIGHT`), `cards` = the rail's height.

Three things that make or break the feel:

- **Drag starts only from the handle, or from the list when it is already
  scrolled to the top and pulled further.** Anywhere else a vertical gesture
  scrolls the list. This is the likeliest thing to feel broken.
- **The map is not resized per frame.** Lay it out at the detent's height and
  call `map.resize()` once the gesture settles. Resizing a WebGL canvas every
  frame is the obvious way to make this janky.
- **`prefers-reduced-motion` snaps between detents** without the tween, matching
  how `src/styles/index.css` handles the detail underlay.

The filter chip row stays visible at every detent — at `cards` it floats over the
top of the full-bleed map.

- [ ] **Step 1: Implement `ListingsDrawer.tsx`**

Composition only; it has no logic of its own to test beyond Task 3's rules.
Exercised end-to-end in Task 12.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/app/seatMap/modelD/ListingsDrawer.tsx
git commit -m "feat: draggable mobile listings drawer"
```

---

### Task 12: Wire the drawer into SeatMapRoot

**Files:**
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx:619-700`

- [ ] **Step 1: Branch the mobile listings region**

Under `isMobile && isModelD`, render `ListingsDrawer` in place of the current
chips-plus-`ListingsPanel` block (lines 619-668), composing the vertical list
from the same `ListingsPanel` with the same props. Under `isMobile && !isModelD`
the existing block is unchanged.

Two wiring rules, both load-bearing:

1. **The rail's `onCenterListing` calls `viewState.setSelection`, not
   `handleSelectFromPanel`.** `handleSelectFromPanel` sets `viewMode: 'detail'`,
   and `showDetailOverlay` derives from it — routing rail scroll through it would
   throw up the full-screen ticket detail on every swipe.
2. **The full-screen overlay is gated on the detent**, because `handleSelect`
   also sets `viewMode: 'detail'` once a pin resolves a listingId:

```tsx
{isMobile && showDetailOverlay && detailListing && (!isModelD || drawer.detent !== 'cards') && ( … )}
```

A pin tap sets `detent = 'cards'`, suppressing the overlay. A row tap only
happens at `full` or `default`, where the overlay is allowed — which is the
decision that mobile model D keeps the full-screen page for list taps.

- [ ] **Step 2: Verify the build and the suite**

Run: `npm run test && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 3: Verify by hand at `/model-d` in a mobile viewport**

Walk the whole loop: drag up to full-screen list and back; drag down to the card
rail; swipe the rail and watch the map pan and the pin highlight; tap a pin and
confirm the drawer drops to the rail with that card centered and **no**
full-screen page; tap a card to expand, press Compare in the sticky bar, press X
and confirm the rail returns to the same card with the map selection intact; tap
a row in the vertical list and confirm the full-screen page still opens. Confirm
the filter chips are reachable at all three detents, and that `/model-a` on
mobile is unchanged.

Per `CLAUDE.md`: do not judge this from a full-page headless screenshot diff —
the map container sits at a fractional offset and Chrome rounds the WebGL layer
inconsistently between runs. Clip per element and cross-check
`__map.getCenter()/getZoom()` and marker transforms numerically.

- [ ] **Step 4: Commit**

```bash
git add src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "feat: model D mobile drawer, rail and in-place expansion"
```

---

### Task 13: Documentation

**Files:**
- Modify: `CLAUDE.md`, `PROJECT.md`, `VENUE_MAP_QA_TEST_CASES.md`

- [ ] **Step 1: Update the docs**

`CLAUDE.md`: the "There are two comparison models" paragraph in Accuracy Notes
becomes three, naming model D's table, modal, sheet and mobile drawer, and
recording that a row tap on mobile under D still opens the full-screen page while
a pin tap drops to the rail. Add `src/app/seatMap/compareTable/` and
`src/app/seatMap/modelD/` to the file map, and the `/model-d` path to the routing
note. `PROJECT.md`: model D in the architecture summary.
`VENUE_MAP_QA_TEST_CASES.md`: cases for the three detents, the pin-tap
transition, the expand/collapse round trip, and the pinned column under
horizontal scroll.

- [ ] **Step 2: Full verification**

Run: `npm run test && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md PROJECT.md VENUE_MAP_QA_TEST_CASES.md
git commit -m "docs: model D"
```
