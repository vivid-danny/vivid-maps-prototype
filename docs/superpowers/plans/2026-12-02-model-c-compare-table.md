# Model C — Compare Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a fourth comparison prototype at `/model-c` where compare is a horizontally
scrolling spec table with a pinned attribute column, shown in a desktop modal or a mobile
near-full-height sheet, and where mobile ticket details arrive as a draggable sheet with a
dedicated header row and a sticky save/checkout bar.

**Architecture:** Model C's surfaces are new files under `src/app/seatMap/compareTable/`,
shared with nothing. `SeatMapRoot` stays single-copy and gains six `isModelC`-gated branches,
so the map, filters, pins and paint cannot drift between models. Pure derivation (attribute
rows, the recommended pick, the "arrives by" date) lives in plain modules with unit tests;
components are thin over them.

**Tech Stack:** React 19, TypeScript, Vite 6, Tailwind 4, MapLibre GL JS 5, `motion` v14,
Vitest 3. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-model-c-compare-table-design.md`

## Global Constraints

- No new dependencies. `motion` (already a dep) provides the sheet drag.
- Run `npm install` before starting — this worktree's `node_modules` goes stale on branch
  switch and the failure reads as a bad import (`Rollup failed to resolve import "motion/react"`).
- Every change to a file shared with models A, B or `off` must be gated on `isModelC` or be
  purely additive. A and B behave exactly as they do today.
- `MAX_COMPARISON` is 5 (`src/app/seatMap/behavior/comparison.ts`). Unchanged.
- Transparent colors are written `rgba(4,9,44,0)`, never `rgba(0,0,0,0)`.
- Pink `#CE3197` is restrained to CTAs. Table chrome is white/gray. Light mode only.
- Component tests render with `renderToStaticMarkup` from `react-dom/server` — there is no
  jsdom or testing-library in this project. Follow `src/app/components/listingCopy.test.tsx`.
- No test pins pixel layout or diffs a full-page map screenshot.
- Verification commands: `npm run test`, `npm run typecheck`, `npm run build`.

## Review Focus

Five conditions the spec implies that no task's happy path exercises. Each has a test added to
the task that owns the code.

1. **Five saved listings at once** — the table renders at `MAX_COMPARISON` columns and the
   label column must stay pinned; the sticky bar's save button must be disabled for a sixth.
   (Tasks 6, 9)
2. **A listing with no row** (`rowNumber === null`, `isUnmapped`) — the "Row & seats" cell must
   drop the part rather than print "Row null", matching `MetaLine`'s rule. (Task 3)
3. **Every saved listing below a 6.0 deal score** — `DealScorePill` renders nothing there, so
   the Recommended badge would sit over an empty cell. The cell must be an em dash and the
   badge must still resolve. (Tasks 3, 4)
4. **A section with no zone** — `996`, `998` and `1000` are structural polygons that resolve to
   no zone, so `VenueMiniPlan` gets no highlight color. (Task 5)
5. **Resizing desktop↔mobile while the compare surface is open** — `CompareShell` must switch
   variant without latching the old one open, the way `SeatMapRoot` already force-closes the
   filter sheets on resize. (Task 7)

---

## File Structure

**Create — `src/app/seatMap/compareTable/`:**

| File | Responsibility |
|---|---|
| `arrivesBy.ts` | Parse `eventInfo.eventDate`, derive a per-listing arrival date, format it |
| `arrivesBy.test.ts` | Window, stability and format |
| `rows.ts` | The row list and the pure cell derivation for one listing |
| `rows.test.ts` | Every cell value, including the no-row and sub-6.0 cases |
| `recommended.ts` | Which saved column earns the badge |
| `recommended.test.ts` | Tie-break and the below-two rule |
| `VenueMiniPlan.tsx` | The Location cell's SVG |
| `ComparisonTable.tsx` | The grid: pinned label column, one column per listing |
| `ComparisonTable.test.tsx` | Pinned column survives five columns; badge placement |
| `CompareShell.tsx` | Modal (desktop) / sheet (mobile) wrapper, header, phase machine |
| `CompareShell.test.tsx` | Variant switch on layout change |
| `useSaveSnackbar.ts` | Snackbar state and the first-vs-later copy |
| `useSaveSnackbar.test.ts` | Copy and the Compare action |
| `SaveSnackbar.tsx` | The dark pill |
| `DetailSheetHeader.tsx` | Close, section/row/seats, quantity select |
| `DetailStickyBar.tsx` | Outline save + filled checkout |
| `DetailStickyBar.test.tsx` | Disabled at capacity |
| `DetailSheet.tsx` | The draggable mobile shell composing the shared detail sections |

**Modify:**

| File | Change |
|---|---|
| `src/app/seatMap/decisionTree/types.ts` | `ComparisonModel` gains `'c'` |
| `src/app/routes.ts` | `/model-c` route and path map entry |
| `src/app/routes.test.ts` | `/model-c` cases |
| `src/app/seatMap/components/PrototypeControls.tsx` | `'c'` in the toggle list and label map |
| `src/app/components/chrome/FilterChips.tsx` | Model C's Compare chip |
| `src/app/seatMap/components/SeatMapRoot.tsx` | The six gated branches |
| `src/app/components/ticketDetail/TicketDetail.tsx` | `showCompare` doc comment names A and C |
| `src/app/components/ticketDetail/TicketDetailHeader.tsx` | Same doc comment |
| `CLAUDE.md`, `PROJECT.md`, `INTERACTION.md` | Model C's route and surfaces |

**One deviation from the spec, decided here.** The spec builds `VenueMiniPlan` from
`sections.geojson`. That file is 305KB over 166 polygons — too heavy to parse and project for a
~64px table cell. `manifest.json` is already fetched and parsed by `useVenueManifest`, which
exposes `sectionCenters: Map<string, { center: [lng, lat] }>`. Task 5 draws the plan from those
centers: one dot per section, the listing's section lit in its zone color. No new fetch, no
polygon projection, same answer to "where is this". The spec's zone-label-and-swatch fallback
stays available if even that reads poorly.

---

### Task 1: Route and model registration

**Files:**
- Modify: `src/app/seatMap/decisionTree/types.ts:4`
- Modify: `src/app/routes.ts:25-36`
- Modify: `src/app/seatMap/components/PrototypeControls.tsx:25-31`
- Test: `src/app/routes.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `ComparisonModel = 'a' | 'b' | 'c' | 'off'`. Every later task's
  `comparisonModel === 'c'` check depends on this.

- [ ] **Step 1: Write the failing test**

In `src/app/routes.test.ts`, add `['/model-c', 'c']` to the existing `it.each` table. The
round-trip test already iterates `PATH_BY_COMPARISON_MODEL`, so it covers the new entry once
the map has it.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- routes`
Expected: FAIL — `/model-c` resolves to model `a` (the fall-through).

- [ ] **Step 3: Register the model**

- `types.ts`: `export type ComparisonModel = 'a' | 'b' | 'c' | 'off';`
- `routes.ts`: `'/model-c': { prototype: 'seatMap', comparisonModel: 'c' }` in `ROUTES`, and
  `c: '/model-c'` in `PATH_BY_COMPARISON_MODEL`.
- `PrototypeControls.tsx`: `'c'` appended to `COMPARISON_MODELS` (after `'b'`) and
  `c: 'Model C'` in `COMPARISON_MODEL_LABELS`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: PASS. `ComparisonModel` is a closed union consumed by `Record<ComparisonModel, …>` in
two places, so typecheck is what proves nothing was missed.

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/decisionTree/types.ts src/app/routes.ts src/app/routes.test.ts src/app/seatMap/components/PrototypeControls.tsx
git commit -m "feat: register model C and its /model-c route"
```

---

### Task 2: "Arrives by" derivation

**Files:**
- Create: `src/app/seatMap/compareTable/arrivesBy.ts`
- Test: `src/app/seatMap/compareTable/arrivesBy.test.ts`

**Interfaces:**
- Consumes: `hashString` from `../behavior/utils`, `Listing` from `../model/types`.
- Produces:
  - `parseEventDate(eventDate: string): Date | null`
  - `arrivesByLabel(listing: Listing, eventDate: string): string` — `'—'` when unparseable.
  - `ARRIVAL_WINDOW_DAYS: Record<DeliveryMethod, [number, number]>` (exported for the test).

`eventInfo.eventDate` is a display string: `'Sat, Jul 5, 2025 at 4:05pm'`. Parse the portion
before `' at '`. Never call `Date.now()`.

Windows, from the spec: `instant_download` → `[1, 3]` days before the event,
`mobile_transfer` → `[2, 6]`. Pick within the window with `hashString(listing.listingId)`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { ARRIVAL_WINDOW_DAYS, arrivesByLabel, parseEventDate } from './arrivesBy';

const EVENT_DATE = 'Sat, Jul 5, 2025 at 4:05pm';

describe('parseEventDate', () => {
  it('reads the date portion of the display string', () => {
    const parsed = parseEventDate(EVENT_DATE);
    expect(parsed?.getFullYear()).toBe(2025);
    expect(parsed?.getMonth()).toBe(6);
    expect(parsed?.getDate()).toBe(5);
  });

  it('returns null for a string it cannot read', () => {
    expect(parseEventDate('sometime next year')).toBeNull();
  });
});

describe('arrivesByLabel', () => {
  it('formats as weekday, short month and day with no year', () => {
    expect(arrivesByLabel(listing('l-1'), EVENT_DATE)).toMatch(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/);
  });

  it('is stable across calls for the same listing', () => {
    expect(arrivesByLabel(listing('l-1'), EVENT_DATE)).toBe(arrivesByLabel(listing('l-1'), EVENT_DATE));
  });

  it.each([
    ['instant_download' as const],
    ['mobile_transfer' as const],
  ])('lands inside the %s window', (method) => {
    const [min, max] = ARRIVAL_WINDOW_DAYS[method];
    const event = parseEventDate(EVENT_DATE)!;
    for (const id of ['l-1', 'l-2', 'l-3', 'l-4', 'l-5', 'l-6', 'l-7']) {
      const label = arrivesByLabel(listing(id, method), EVENT_DATE);
      const days = daysBefore(event, label);
      expect(days).toBeGreaterThanOrEqual(min);
      expect(days).toBeLessThanOrEqual(max);
    }
  });

  it('never has instant download arrive later than the slowest transfer', () => {
    expect(ARRIVAL_WINDOW_DAYS.instant_download[1]).toBeLessThanOrEqual(
      ARRIVAL_WINDOW_DAYS.mobile_transfer[1],
    );
  });

  it('falls back to an em dash when the event date is unreadable', () => {
    expect(arrivesByLabel(listing('l-1'), 'sometime next year')).toBe('—');
  });
});
```

Write the `listing(id, method)` factory in the pattern of
`src/app/seatMap/decisionTree/ranking.test.ts`, and a `daysBefore(event, label)` helper that
re-parses the formatted label against the event's year.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- arrivesBy`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `arrivesBy.ts`**

Format with `toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })`.
Construct the arrival date from the parsed event date minus the hashed offset, using
`setDate()` on a copy so month boundaries roll correctly.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- arrivesBy`
Expected: PASS

- [ ] **Step 5: Pin one exact label**

Add a test asserting the literal string `arrivesByLabel(listing('l-1'), EVENT_DATE)` returns —
run the suite once, read the value, and write it in. A characterization test here is what
catches a later change to the hash or the offsets.

- [ ] **Step 6: Commit**

```bash
git add src/app/seatMap/compareTable/arrivesBy.ts src/app/seatMap/compareTable/arrivesBy.test.ts
git commit -m "feat: derive a per-listing arrives-by date for the compare table"
```

---

### Task 3: Attribute rows and cell derivation

**Files:**
- Create: `src/app/seatMap/compareTable/rows.ts`
- Test: `src/app/seatMap/compareTable/rows.test.ts`

**Interfaces:**
- Consumes: `arrivesByLabel` (Task 2), `formatPrice` from `../behavior/utils`,
  `listingSeatLabel` from `../behavior/seatNumbers`.
- Produces:
  ```ts
  export type CompareRowKey =
    | 'seatView' | 'location' | 'price' | 'dealScore' | 'section'
    | 'rowSeats' | 'delivery' | 'arrivesBy' | 'clearView'
    | 'seatedTogether' | 'instantDelivery';

  export interface CompareRow { key: CompareRowKey; label: string }
  export const COMPARE_ROWS: readonly CompareRow[];

  export type CompareCell =
    | { kind: 'seatView'; url: string; alt: string }
    | { kind: 'miniPlan'; sectionId: string }
    | { kind: 'price'; amount: string }
    | { kind: 'dealScore'; score: number }
    | { kind: 'check'; on: boolean }
    | { kind: 'text'; value: string };

  export function compareCell(
    key: CompareRowKey,
    listing: Listing,
    eventDate: string,
  ): CompareCell;
  ```

`COMPARE_ROWS` order and labels, verbatim from the spec: Seat view, Location, Price, Deal
score, Section, Row & seats, Delivery, Arrives by, Clear view, Seated together, Instant
delivery.

Derivation rules the cells encode — all of them tested here, so the components stay dumb:

- `price` → `{ kind: 'price', amount: formatPrice(listing.price) }`. `feePerTicket` is **not**
  surfaced; every other surface treats `price` as fee-inclusive.
- `dealScore` → `{ kind: 'dealScore', score }` at 6.0 and above, `{ kind: 'text', value: '—' }`
  below, because `DealScorePill` renders nothing under 6.0.
- `rowSeats` → the non-null parts of `[rowNumber === null ? null : \`Row ${rowNumber}\`,
  listingSeatLabel(listing)]` joined with `' · '`; `'—'` when both are null. This follows
  `MetaLine`'s rule that an unknown part is dropped, never placeheld.
- `clearView` → `{ kind: 'check', on: !listing.isObstructed }`
- `seatedTogether` → `{ kind: 'check', on: listing.quantityAvailable > 1 }`
- `instantDelivery` → `{ kind: 'check', on: listing.delivery.method === 'instant_download' }`

- [ ] **Step 1: Write the failing test**

```ts
describe('COMPARE_ROWS', () => {
  it('lists the eleven attributes in Figma order', () => {
    expect(COMPARE_ROWS.map((row) => row.key)).toEqual([
      'seatView', 'location', 'price', 'dealScore', 'section',
      'rowSeats', 'delivery', 'arrivesBy', 'clearView',
      'seatedTogether', 'instantDelivery',
    ]);
  });
});

describe('compareCell', () => {
  it('prints the price without breaking out the fee', () => {
    expect(compareCell('price', listing({ price: 51600, feePerTicket: 900 }), EVENT_DATE))
      .toEqual({ kind: 'price', amount: '$516' });
  });

  it('keeps a deal score at the 6.0 floor', () => {
    expect(compareCell('dealScore', listing({ dealScore: 6 }), EVENT_DATE))
      .toEqual({ kind: 'dealScore', score: 6 });
  });

  it('falls back to an em dash below the pill floor', () => {
    expect(compareCell('dealScore', listing({ dealScore: 5.9 }), EVENT_DATE))
      .toEqual({ kind: 'text', value: '—' });
  });

  it('joins row and seats', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: 19, seatIds: ['A19-5', 'A19-6'] }), EVENT_DATE))
      .toEqual({ kind: 'text', value: 'Row 19 · Seats 5-6' });
  });

  it('drops the row part when the listing has no row', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: null, seatIds: ['A19-5'] }), EVENT_DATE))
      .toEqual({ kind: 'text', value: 'Seat 5' });
  });

  it('is an em dash when neither row nor seats are known', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: null, seatIds: [], isUnmapped: true }), EVENT_DATE))
      .toEqual({ kind: 'text', value: '—' });
  });

  it.each([
    ['clearView', { isObstructed: true }, false],
    ['clearView', { isObstructed: false }, true],
    ['seatedTogether', { quantityAvailable: 1 }, false],
    ['seatedTogether', { quantityAvailable: 2 }, true],
  ] as const)('derives the %s check', (key, overrides, on) => {
    expect(compareCell(key, listing(overrides), EVENT_DATE)).toEqual({ kind: 'check', on });
  });

  it.each([
    ['instant_download' as const, true],
    ['mobile_transfer' as const, false],
  ])('marks instant delivery for %s', (method, on) => {
    expect(compareCell('instantDelivery', listing({ delivery: delivery(method) }), EVENT_DATE))
      .toEqual({ kind: 'check', on });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- rows`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `rows.ts`**

A `switch` on `key` returning the union members above.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- rows`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/rows.ts src/app/seatMap/compareTable/rows.test.ts
git commit -m "feat: derive compare-table attribute cells from a listing"
```

---

### Task 4: The recommended column

**Files:**
- Create: `src/app/seatMap/compareTable/recommended.ts`
- Test: `src/app/seatMap/compareTable/recommended.test.ts`

**Interfaces:**
- Produces: `recommendedListingId(listings: Listing[]): string | null`

Rules: highest `dealScore` wins; ties break to the lower `price`; `null` when fewer than two
listings, since there is nothing to recommend between. Deal score below 6.0 does **not**
disqualify a listing — a set where every score is under the pill floor still gets a badge, over
a column whose deal cell is an em dash (Review Focus 3).

- [ ] **Step 1: Write the failing test**

```ts
describe('recommendedListingId', () => {
  it('returns null for an empty set', () => {
    expect(recommendedListingId([])).toBeNull();
  });

  it('returns null for a single listing', () => {
    expect(recommendedListingId([listing({ listingId: 'a' })])).toBeNull();
  });

  it('picks the highest deal score', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 7.3 }),
      listing({ listingId: 'b', dealScore: 9.1 }),
    ])).toBe('b');
  });

  it('breaks a tie on the lower price', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 8, price: 9000 }),
      listing({ listingId: 'b', dealScore: 8, price: 7000 }),
    ])).toBe('b');
  });

  it('still picks one when every score is below the pill floor', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 4 }),
      listing({ listingId: 'b', dealScore: 5 }),
    ])).toBe('b');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- recommended`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `recommendedListingId`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- recommended`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/recommended.ts src/app/seatMap/compareTable/recommended.test.ts
git commit -m "feat: pick the recommended compare-table column"
```

---

### Task 5: `VenueMiniPlan`

**Files:**
- Create: `src/app/seatMap/compareTable/VenueMiniPlan.tsx`

**Interfaces:**
- Consumes: `SectionManifestEntry` from `../maplibre/useVenueManifest`.
- Produces:
  ```tsx
  export function VenueMiniPlan(props: {
    sectionId: string;
    sectionCenters: Map<string, SectionManifestEntry>;
    /** Zone color for the lit section, or null for a section with no zone. */
    highlightColor: string | null;
    className?: string;
  }): JSX.Element;
  ```

A dot per entry in `sectionCenters`, normalized from the set's lng/lat bounds into a square
viewBox. Unlit dots take the dim grey `#E4E4EE` that `zoneInventory/VenuePlan.tsx` uses. The lit
dot takes `highlightColor`, falling back to the ink accent when it is null — a structural
polygon (`996`, `998`, `1000`) resolves to no zone and must still render (Review Focus 4).
`aria-hidden`, since the Section row states the same fact in words.

Renders an empty viewBox when `sectionCenters` is empty — the manifest loads async and the
table can mount first.

- [ ] **Step 1: Write the failing test**

Create `src/app/seatMap/compareTable/VenueMiniPlan.test.tsx`:

```tsx
it('lights the named section in its zone color', () => {
  const html = renderToStaticMarkup(
    <VenueMiniPlan sectionId="2" sectionCenters={centers(['1', '2'])} highlightColor="#CE3197" />,
  );
  expect(html).toContain('#CE3197');
});

it('renders a section with no zone without a zone color', () => {
  const html = renderToStaticMarkup(
    <VenueMiniPlan sectionId="996" sectionCenters={centers(['1', '996'])} highlightColor={null} />,
  );
  expect(html).toContain('<svg');
  expect(html).not.toContain('undefined');
});

it('renders with an empty manifest', () => {
  const html = renderToStaticMarkup(
    <VenueMiniPlan sectionId="2" sectionCenters={new Map()} highlightColor={null} />,
  );
  expect(html).toContain('<svg');
});
```

Write `centers(ids)` as a factory producing a `Map` of distinct `[lng, lat]` pairs.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- VenueMiniPlan`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `VenueMiniPlan.tsx`**

Guard the bounds normalization against a zero-width or zero-height span (a single section, or
all sections on one line) — divide by `span || 1`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- VenueMiniPlan`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/VenueMiniPlan.tsx src/app/seatMap/compareTable/VenueMiniPlan.test.tsx
git commit -m "feat: draw a venue mini plan from manifest section centers"
```

---

### Task 6: `ComparisonTable`

**Files:**
- Create: `src/app/seatMap/compareTable/ComparisonTable.tsx`
- Test: `src/app/seatMap/compareTable/ComparisonTable.test.tsx`

**Interfaces:**
- Consumes: `COMPARE_ROWS`, `compareCell`, `CompareCell` (Task 3), `recommendedListingId`
  (Task 4), `VenueMiniPlan` (Task 5), `DealScorePill` from
  `../../components/listingRow/DealScorePill`.
- Produces:
  ```tsx
  export function ComparisonTable(props: {
    listings: Listing[];
    eventDate: string;
    sectionCenters: Map<string, SectionManifestEntry>;
    /** sectionId -> zone color, same map the listings panel uses. */
    zoneColorBySectionId: Map<string, string>;
    onSelectListing: (listing: Listing) => void;
  }): JSX.Element;
  ```

A CSS grid: `gridTemplateColumns: \`var(--compare-label-col) repeat(${n}, var(--compare-col))\``
with the two widths set as inline custom properties on the grid. Label cells get
`sticky left-0 z-10 bg-white` and a right hairline. The grid sits in an
`overflow-x-auto` container.

The seat-view cell is a button that calls `onSelectListing` — opening a listing from the table
is the spec's stated behavior. The "Recommended" badge renders above the column whose listing
matches `recommendedListingId(listings)`.

Each `CompareCell` kind renders: `seatView` → `<img>`; `miniPlan` → `VenueMiniPlan` with the
zone color looked up from `zoneColorBySectionId`; `price` → the amount with a `text-footnote`
" ea" and the "Fees Incl." qualifier above it, matching `PriceStack`; `dealScore` →
`DealScorePill`; `check` → a check glyph or an em dash; `text` → the string.

- [ ] **Step 1: Write the failing test**

```tsx
it('keeps every attribute label in a sticky first column at five listings', () => {
  const html = renderToStaticMarkup(<ComparisonTable {...props(5)} />);
  for (const row of COMPARE_ROWS) expect(html).toContain(row.label);
  expect(html.match(/sticky/g)?.length).toBeGreaterThanOrEqual(COMPARE_ROWS.length);
});

it('renders one column per listing', () => {
  const html = renderToStaticMarkup(<ComparisonTable {...props(3)} />);
  expect(html.match(/Section 1\b/g)).toBeTruthy();
  expect(html).toContain('repeat(3,');
});

it('badges the recommended column and only that one', () => {
  const html = renderToStaticMarkup(<ComparisonTable {...props(3)} />);
  expect(html.match(/Recommended/g)).toHaveLength(1);
});

it('shows no badge for a single saved listing', () => {
  expect(renderToStaticMarkup(<ComparisonTable {...props(1)} />)).not.toContain('Recommended');
});

it('prints the fees qualifier beside the price', () => {
  expect(renderToStaticMarkup(<ComparisonTable {...props(2)} />)).toContain('Fees Incl.');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- ComparisonTable`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `ComparisonTable.tsx`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- ComparisonTable`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/ComparisonTable.tsx src/app/seatMap/compareTable/ComparisonTable.test.tsx
git commit -m "feat: render the compare table with a pinned attribute column"
```

---

### Task 7: `CompareShell`

**Files:**
- Create: `src/app/seatMap/compareTable/CompareShell.tsx`
- Test: `src/app/seatMap/compareTable/CompareShell.test.tsx`

**Interfaces:**
- Consumes: `LayoutMode` from `../model/types`.
- Produces:
  ```tsx
  export function CompareShell(props: {
    isOpen: boolean;
    layoutMode: LayoutMode;
    savedCount: number;
    onClearAll: () => void;
    onClose: () => void;
    children: React.ReactNode;
  }): JSX.Element | null;
  ```

Reuse `ComparisonView`'s four-phase `closed | entering | open | exiting` machine verbatim —
same `useEffect`, same `handleAnimationEnd` guard against bubbled events, same Escape listener,
same `fixed inset-0 z-[80]` root. The difference is the surface class:

- desktop → centered modal, `w-[min(960px,90vw)] max-h-[80vh] rounded-lg`, reusing the
  existing `.compare-panel--*` keyframes
- mobile → bottom sheet, `w-full h-[92vh] rounded-t-lg`, reusing `.compare-sheet--*`

Header: `Compare ({savedCount})` left; `Clear all` and a close `X` right.

**Review Focus 5.** The shell must not latch the wrong variant across a resize. `layoutMode`
drives the surface class on every render rather than being captured into state, so a
desktop→mobile change re-renders as a sheet. Do not memoize the surface class on mount.

- [ ] **Step 1: Write the failing test**

```tsx
it('renders nothing while closed', () => {
  expect(renderToStaticMarkup(<CompareShell {...props({ isOpen: false })} />)).toBe('');
});

it('is a centered modal on desktop', () => {
  const html = renderToStaticMarkup(<CompareShell {...props({ layoutMode: 'desktop' })} />);
  expect(html).toContain('compare-panel--');
  expect(html).not.toContain('compare-sheet--');
});

it('is a bottom sheet on mobile', () => {
  const html = renderToStaticMarkup(<CompareShell {...props({ layoutMode: 'mobile' })} />);
  expect(html).toContain('compare-sheet--');
  expect(html).not.toContain('compare-panel--');
});

it('titles itself with the saved count and offers Clear all', () => {
  const html = renderToStaticMarkup(<CompareShell {...props({ savedCount: 3 })} />);
  expect(html).toContain('Compare (3)');
  expect(html).toContain('Clear all');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- CompareShell`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `CompareShell.tsx`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- CompareShell`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/CompareShell.tsx src/app/seatMap/compareTable/CompareShell.test.tsx
git commit -m "feat: add the compare modal and sheet shell"
```

---

### Task 8: Save snackbar

**Files:**
- Create: `src/app/seatMap/compareTable/useSaveSnackbar.ts`
- Create: `src/app/seatMap/compareTable/SaveSnackbar.tsx`
- Test: `src/app/seatMap/compareTable/useSaveSnackbar.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const FIRST_SAVE_MESSAGE = "Saved! Pick another and we'll line them up side by side.";
  export const LATER_SAVE_MESSAGE = 'Saved! Ready to compare whenever you are.';
  export const SNACKBAR_DISMISS_MS = 4000;

  export interface SnackbarState {
    message: string;
    /** 'Compare' from the second save on; null on the first. */
    actionLabel: string | null;
    /** Bumped per save so a repeat message restarts the animation. */
    key: number;
  }

  export function buildSnackbar(savedCount: number): SnackbarState | null;

  export function useSaveSnackbar(): {
    snackbar: SnackbarState | null;
    notifySaved: (savedCount: number) => void;
    dismiss: () => void;
  };
  ```

  ```tsx
  export function SaveSnackbar(props: {
    snackbar: SnackbarState | null;
    onAction: () => void;
    onDismiss: () => void;
    className?: string;
  }): JSX.Element | null;
  ```

`buildSnackbar` carries the rule so it is testable without a renderer: `savedCount <= 0` →
`null` (un-saving raises nothing); `1` → first message, no action; `2` and above → later
message with `'Compare'`.

`useSaveSnackbar` holds the state, bumps `key`, and clears after `SNACKBAR_DISMISS_MS`,
resetting the timer on a new save. Clear the timeout on unmount.

- [ ] **Step 1: Write the failing test**

```ts
describe('buildSnackbar', () => {
  it('says nothing when the save count drops to zero', () => {
    expect(buildSnackbar(0)).toBeNull();
  });

  it('offers no action on the first save', () => {
    expect(buildSnackbar(1)).toMatchObject({ message: FIRST_SAVE_MESSAGE, actionLabel: null });
  });

  it('offers Compare from the second save on', () => {
    expect(buildSnackbar(2)).toMatchObject({ message: LATER_SAVE_MESSAGE, actionLabel: 'Compare' });
    expect(buildSnackbar(5)).toMatchObject({ message: LATER_SAVE_MESSAGE, actionLabel: 'Compare' });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- useSaveSnackbar`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `useSaveSnackbar.ts` and `SaveSnackbar.tsx`**

The pill is dark (`bg-ink`), white text, a check glyph, the optional action as a text button in
`#CE3197`, and an `X`. `role="status"`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- useSaveSnackbar`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/useSaveSnackbar.ts src/app/seatMap/compareTable/useSaveSnackbar.test.ts src/app/seatMap/compareTable/SaveSnackbar.tsx
git commit -m "feat: add the save-to-compare snackbar"
```

---

### Task 9: Detail sheet header and sticky bar

**Files:**
- Create: `src/app/seatMap/compareTable/DetailSheetHeader.tsx`
- Create: `src/app/seatMap/compareTable/DetailStickyBar.tsx`
- Test: `src/app/seatMap/compareTable/DetailStickyBar.test.tsx`

**Interfaces:**
- Consumes: `ChipSelect` from `../../components/chrome/Select`, `listingSeatLabel` from
  `../behavior/seatNumbers`, `MAX_COMPARISON` from `../behavior/comparison`.
- Produces:
  ```tsx
  export function DetailSheetHeader(props: {
    listing: Listing;
    quantity: number;
    onQuantityChange: (quantity: number) => void;
    onClose: () => void;
  }): JSX.Element;

  export function DetailStickyBar(props: {
    isSaved: boolean;
    isAtCapacity: boolean;
    onToggleSave: () => void;
    onCheckout: () => void;
  }): JSX.Element;
  ```

Header, per the Figma: a close `X` on the left, then `Section {sectionLabel}` with
`Row {rowNumber}` and the seat label beneath it, then the quantity select on the right. Drop the
row part when `rowNumber` is null, as everywhere else.

Sticky bar: two equal-width buttons. Save is an **outline** variant — white fill, `#CE3197`
border and text — reading "Save to compare" or "Saved". Checkout is the filled primary.
`isAtCapacity` disables save with `title={\`You can compare up to ${MAX_COMPARISON} listings\`}`,
matching `TicketDetailHeader`'s existing copy (Review Focus 1).

- [ ] **Step 1: Write the failing test**

```tsx
it('reads "Save to compare" when the listing is not saved', () => {
  const html = renderToStaticMarkup(<DetailStickyBar {...props({ isSaved: false })} />);
  expect(html).toContain('Save to compare');
  expect(html).toContain('Checkout');
});

it('reads "Saved" once saved', () => {
  expect(renderToStaticMarkup(<DetailStickyBar {...props({ isSaved: true })} />)).toContain('Saved');
});

it('disables saving at capacity and says why', () => {
  const html = renderToStaticMarkup(
    <DetailStickyBar {...props({ isSaved: false, isAtCapacity: true })} />,
  );
  expect(html).toContain('disabled');
  expect(html).toContain('You can compare up to 5 listings');
});

it('never disables saving for a listing already in the set', () => {
  const html = renderToStaticMarkup(
    <DetailStickyBar {...props({ isSaved: true, isAtCapacity: true })} />,
  );
  expect(html).not.toContain('disabled');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- DetailStickyBar`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement both components**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- DetailStickyBar`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/DetailSheetHeader.tsx src/app/seatMap/compareTable/DetailStickyBar.tsx src/app/seatMap/compareTable/DetailStickyBar.test.tsx
git commit -m "feat: add model C's detail sheet header and sticky bar"
```

---

### Task 10: `DetailSheet`

**Files:**
- Create: `src/app/seatMap/compareTable/DetailSheet.tsx`

**Interfaces:**
- Consumes: `DetailSheetHeader`, `DetailStickyBar` (Task 9), and the shared detail sections
  `TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`, `TicketDetailPerks`,
  plus `DetailRow`/`DetailSection` from `../../components/ticketDetail/`. `motion` from
  `motion/react`.
- Produces:
  ```tsx
  export const SHEET_SNAP = { peek: 0.6, expanded: 0.92 } as const;

  export function DetailSheet(props: {
    listing: Listing;
    eventInfo: EventInfo;
    quantity: number;
    onQuantityChange: (quantity: number) => void;
    isSaved: boolean;
    isAtCapacity: boolean;
    onToggleSave: () => void;
    onClose: () => void;
    onSeeAllInSection?: () => void;
    /** Fires when a drag settles on a snap point — the root receding depends on it. */
    onSnapChange: (snap: 'peek' | 'expanded') => void;
    /** Fires when the open or close animation finishes, advancing `detailPhase`. */
    onAnimationComplete: () => void;
  }): JSX.Element;
  ```

A `motion.div` with `drag="y"`, low `dragElastic` (0.05), `dragConstraints` spanning peek to
expanded, opening at `peek`. On release, pick the target snap by velocity first (a flick past
~500 px/s wins regardless of position), then by nearest position. A downward release below peek
calls `onClose`.

**Drag listeners live on the handle and `DetailSheetHeader` only** — put `drag` on the
`motion.div` but set `dragListener={false}` and start drags from a `useDragControls` bound to
the handle and header. This is what keeps the content scrollable and leaves MapLibre's
pinch/pan alone (stated anti-goal).

The composed body, in order: drag handle, `DetailSheetHeader`, seat-view image,
`TicketDetailInfo`, `TicketDetailEventInfo`, `TicketDetailDelivery`, `TicketDetailPerks`, the
Seated Together and Notes sections as `TicketDetail` renders them, then `DetailStickyBar` fixed
to the sheet's bottom. `TicketDetailHeader` and `TicketDetailCheckout` are **not** used — the
header row and the sticky bar replace them.

No `map.resize()` here. The root owns that, and a peek→expanded settle must not trigger one.

- [ ] **Step 1: Write the failing test**

Create `src/app/seatMap/compareTable/DetailSheet.test.tsx`. `renderToStaticMarkup` runs
`motion` components fine for a static snapshot.

```tsx
it('composes the shared detail sections without the photo header or checkout block', () => {
  const html = renderToStaticMarkup(<DetailSheet {...props()} />);
  expect(html).toContain('Section 214');
  expect(html).toContain('Save to compare');
  expect(html).toContain('Checkout');
});

it('opens at the peek snap point', () => {
  expect(SHEET_SNAP.peek).toBeLessThan(SHEET_SNAP.expanded);
});
```

Keep the assertions to composition and the snap constants — drag behavior needs a pointer and
is covered by manual verification in Task 12, not by a unit test.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- DetailSheet`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `DetailSheet.tsx`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- DetailSheet`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/compareTable/DetailSheet.tsx src/app/seatMap/compareTable/DetailSheet.test.tsx
git commit -m "feat: add model C's draggable mobile detail sheet"
```

---

### Task 11: Model C's Compare chip

**Files:**
- Modify: `src/app/components/chrome/FilterChips.tsx:128,139-152`
- Test: `src/app/components/chrome/FilterChips.test.tsx` (create)

**Interfaces:**
- Consumes: `ComparisonModel` with `'c'` (Task 1).
- Produces: nothing new. `FilterChips`' prop list is unchanged.

Today: `const showCompare = comparisonModel === 'a' && comparedCount > 0 && !!onOpenComparison;`

Change to admit `'c'` as well, and give model C its own label. Model A's chip stays a glyph
plus a bare count; model C's reads `Compare (n)`, matching the Figma. Both still appear only
once something is saved. `resolveChipLabel` from `./FilterDropdown` already formats
`"Compare (2)"` — use it rather than interpolating.

- [ ] **Step 1: Write the failing test**

```tsx
it('shows no compare chip before anything is saved', () => {
  expect(renderToStaticMarkup(<FilterChips {...props({ comparisonModel: 'c', comparedCount: 0 })} />))
    .not.toContain('Compare');
});

it('names the chip with its count under model C', () => {
  expect(renderToStaticMarkup(<FilterChips {...props({ comparisonModel: 'c', comparedCount: 2 })} />))
    .toContain('Compare (2)');
});

it('keeps model A on a bare count', () => {
  const html = renderToStaticMarkup(<FilterChips {...props({ comparisonModel: 'a', comparedCount: 2 })} />);
  expect(html).not.toContain('Compare (2)');
  expect(html).toContain('aria-label="Compare 2 listings"');
});

it('shows no compare chip under model B or off', () => {
  for (const model of ['b', 'off'] as const) {
    expect(renderToStaticMarkup(<FilterChips {...props({ comparisonModel: model, comparedCount: 2 })} />))
      .not.toContain('Compare (2)');
  }
});
```

`props()` must pass `onOpenComparison`, since `showCompare` requires it.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- FilterChips`
Expected: FAIL — model C renders no chip.

- [ ] **Step 3: Widen the compare-chip branch**

- [ ] **Step 4: Run the full suite**

Run: `npm run test`
Expected: PASS, including the existing `FilterDropdown` and `ScrollRow` tests — this file is
shared with A and B.

- [ ] **Step 5: Commit**

```bash
git add src/app/components/chrome/FilterChips.tsx src/app/components/chrome/FilterChips.test.tsx
git commit -m "feat: give model C a named Compare chip in the filter row"
```

---

### Task 12: Wire model C into `SeatMapRoot`, and document it

**Files:**
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx`
- Modify: `src/app/components/ticketDetail/TicketDetail.tsx:20`
- Modify: `src/app/components/ticketDetail/TicketDetailHeader.tsx:11`
- Modify: `CLAUDE.md`, `PROJECT.md`, `INTERACTION.md`

**Interfaces:**
- Consumes: everything from Tasks 1–11.
- Produces: a working `/model-c`.

The six gated branches, verbatim from the spec — this is the complete set:

1. `const isModelC = comparisonModel === 'c';` beside the existing `isModelA`.
2. `const comparison = useComparison(isModelC ? model.listings : viewState.listings);` — saved
   columns persist through filter changes under C only.
3. `showCompare={isModelA || isModelC}` at both `TicketDetail` call sites.
4. In the mobile detail block, `isModelC ? <DetailSheet …/> : <div className={…}><TicketDetail …/></div>`.
5. Two new siblings beside `<ComparisonView>`:
   `<CompareShell isOpen={isModelC && comparison.isComparisonOpen} …>` wrapping
   `<ComparisonTable …/>`, and `{isModelC && <SaveSnackbar …/>}`; plus the `useSaveSnackbar()`
   call and a `notifySaved` wrapper around `handleToggleCompare` that fires only when the
   toggle *adds*.

   `ComparisonTable`'s `onSelectListing` must be the existing `handleViewFromComparison`, not a
   new callback — it already closes the surface and guards against closing a detail that is
   already open. `eventDate` comes from `model.eventInfo.eventDate`, `sectionCenters` from the
   `useVenueManifest` call already at the top of the component, and `zoneColorBySectionId` from
   the existing memo.

   `SaveSnackbar`'s `onAction` opens the table (`comparison.openComparison`).
6. A helper so the `detail-underlay--*` class is empty while C's sheet sits at peek: track the
   sheet's snap in state via `onSnapChange` and compute
   `isModelC && snap === 'peek' ? '' : \`detail-underlay--${detailPhase}\``.

**Two things that must *not* change,** called out because an executor is likely to add them:

- `comparedListingIds={comparison.comparedIds}` on `<LazyMapLibreVenue>` stays as it is, with no
  model branch. Saved listings get model A's compared-pin treatment under C too.
- `map.resize()` fires only when the sheet finishes opening or closing — hang it off
  `onAnimationComplete`, never off `onSnapChange`. A peek→expanded drag must not resize the
  canvas (stated anti-goal: the sheet must not fight the map).

Also: `DetailSheet`'s `onAnimationComplete` advances `detailPhase` where A and B use
`onAnimationEnd`. Add the comment at the phase machine explaining that C uses the lifecycle but
not the CSS animation, so half-used shared state does not read as a bug.

Doc comments in `TicketDetail` and `TicketDetailHeader` currently say "Model A's add-to-tray
affordance" — make them name A and C.

- [ ] **Step 1: Write the failing test**

There is no renderer for `SeatMapRoot` (it mounts MapLibre). Verification here is typecheck,
build and manual. Instead, assert the one piece of wiring that *is* pure — add to
`src/app/seatMap/behavior/comparison.test.ts`:

```ts
it('keeps a saved id that is absent from the filtered set but present in the full one', () => {
  const saved = ['keep'];
  expect(reconcileComparison(saved, [listing('keep'), listing('other')])).toBe(saved);
  expect(reconcileComparison(saved, [listing('other')])).toEqual([]);
});
```

This pins the mechanism branch 2 relies on: passing the unfiltered set is what makes a saved
column survive.

- [ ] **Step 2: Run the test to verify it fails or already passes**

Run: `npm run test -- comparison`
Expected: PASS if `reconcileComparison` already behaves this way — this is a characterization
test protecting branch 2, not new behavior. If it fails, stop: the premise of branch 2 is wrong.

- [ ] **Step 3: Apply the six branches**

- [ ] **Step 4: Verify**

Run: `npm run test && npm run typecheck && npm run build`
Expected: all PASS.

- [ ] **Step 5: Manual verification**

Start `npm run dev`. Check, and capture a screenshot of each under `.context/`:

- `/model-c` desktop: filter row has no Compare chip; open a listing; save from the photo chip;
  snackbar appears; save a second; snackbar offers Compare; chip reads "Compare (2)"; the modal
  opens centered with the label column pinned while the columns scroll; `Clear all` empties and
  closes.
- `/model-c` at 375×812: the detail opens as a sheet at peek with the map still bright; drag up
  to expanded and the page recedes; drag down dismisses; the sticky bar's two buttons work; the
  compare sheet opens near-full-height.
- Narrow the price filter past a saved listing and confirm its column stays in the table.
- `/model-a` and `/model-b`: unchanged — tray still opens from the chip, decision panel still
  narrows, mobile detail is still the full-screen overlay.

- [ ] **Step 6: Update the documentation**

- `CLAUDE.md`: the architecture note listing the routes gains `/model-c`; the accuracy note
  "There are two comparison models" becomes three and describes C in a sentence; add the
  `compareTable/` folder to the file map.
- `PROJECT.md` and `INTERACTION.md`: model C's surfaces.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: wire model C's compare table and detail sheet into the seat map"
```

---

## Notes for the executor

- Tasks 2–5 are independent of each other and of 1. Tasks 6–10 depend on their inputs as listed.
  Task 12 depends on everything.
- `npm run test -- <name>` filters by file path substring; there is no `--watch` in CI mode.
- There is no lint script. `npm run typecheck` plus `npm run build` is the gate.
- If `VenueMiniPlan` reads poorly at table-cell size, the spec's agreed fallback is a zone label
  with a `getZoneColor` swatch. Take it rather than growing the task.
