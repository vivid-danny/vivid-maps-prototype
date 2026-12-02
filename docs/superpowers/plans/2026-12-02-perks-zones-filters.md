# Perks and Zones Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Perks and Zones filter chips from decoration into real multi-select filters whose options come from the listing data and which narrow the list, pins and map through the one existing filter path.

**Architecture:** A zone table in `model/zones.ts` replaces the vestigial tier slug as the single source of truth for zone id, label and color. The comparison itself moves out of the view-state hook into `behavior/rules.ts` as a pure `matchesListingFilters`, so it can be tested without rendering. Two new UI pieces — a Popover-shaped `FilterDropdown` for desktop and shared `FilterLists` rows used by both desktop and mobile — sit on top. `FilterSheet` gains a `mode` prop rather than growing a sibling component.

**Tech Stack:** React 18.3, TypeScript, Vite 6, Tailwind 4, lucide-react, motion, Vitest.

**Spec:** [docs/superpowers/specs/2026-12-02-perks-zones-filters-design.md](../specs/2026-12-02-perks-zones-filters-design.md)

## Global Constraints

- Zone ids are plain `string`. `SectionConfig.zone` keeps its `string` type and `getZoneColor(zoneName: string)` keeps its signature, so `paintExpressions.ts` and `SeatMapRoot`'s `zoneColorBySectionId` are **not** modified.
- Zone ids and labels, verbatim: `lower-box` / "Lower Box" / `#D45196` (sections 1–98); `club-reserved` / "Club Reserved" / `#30C096` (200–299); `upper-out-infield` / "Upper Out/Infield" / `#4C85D0` (300–400). Sections outside those ranges resolve to `undefined` — there is no `unknown` zone member.
- New `rng` draws in `createListingFromGroup` must come after **every** existing draw in that function (the last is `rng.random()` inside the `dealScore` expression), or every price and deal score in the venue shifts.
- Perks are AND (`every`), zones are OR (`has`). An empty set means no constraint.
- `FilterDropdown`'s primitive layer must expose a standard popover API — trigger element, separately-rendered anchored content, `open` / `onOpenChange` controlled from outside. No `renderPanel` callback, no internal-only open state.
- The desktop panel must be portalled to the app root: the listings sidebar is `rounded-lg overflow-hidden` and the panel overlaps the map.
- No new runtime dependencies. No positioning library.
- Tests cover pure logic only. UI is verified visually in the browser.
- Test command: `npx vitest run <path>`. Type check: `npm run typecheck`.

## Review Focus

1. **A listing whose section has no zone** (996, 998, 1000) with a zone filter active — must be excluded without throwing on `undefined`. → Task 4.
2. **The selected listing being filtered out** by a perk or zone change — must clear back to the listings view, as the quantity filter already does. → Task 5.
3. **`clearFilters()` while a decision question is active** — the reset-on-change effect must not fire a second reset or loop. → Task 11.
4. **Every perk and every zone having listings behind it** — a menu option that can never return anything is the spec's anti-goal. → Task 3.
5. **Zone dots under the `branded` and `deal` themes** — the menu reads `ZONES`, not the map's current paint, so dots stay correct when the map isn't painting by zone. → Task 7.

Items 1 and 4 are pinned by unit tests in their tasks. Items 2, 3 and 5 live in rendered components, which this repo verifies in the browser rather than in Vitest — each is called out as a named expectation in its task's verification step rather than left to a general "check it works".

---

### Task 1: Zone table

**Files:**
- Create: `src/app/seatMap/model/zones.ts`
- Test: `src/app/seatMap/model/zones.test.ts`

**Interfaces:**
- Consumes: `Listing` from `../model/types`.
- Produces: `export interface Zone { id: string; label: string; color: string }`; `export const ZONES: Zone[]`; `export function getZone(sectionId: string): Zone | undefined`; `export function getAvailableZones(listings: Listing[]): Zone[]`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('getZone', () => {
  it.each([
    ['1', 'lower-box'], ['98', 'lower-box'],
    ['204', 'club-reserved'], ['299', 'club-reserved'],
    ['306', 'upper-out-infield'], ['400', 'upper-out-infield'],
  ])('maps section %s to %s', (sectionId, zoneId) => {
    expect(getZone(sectionId)?.id).toBe(zoneId);
  });

  it.each(['996', '998', '1000', '99', '150'])('has no zone for section %s', (sectionId) => {
    expect(getZone(sectionId)).toBeUndefined();
  });

  it('resolves non-numeric section names by pattern', () => {
    expect(getZone('Club Level')?.id).toBe('club-reserved');
    expect(getZone('Upper Terrace')?.id).toBe('upper-out-infield');
  });
});

describe('getAvailableZones', () => {
  it('returns only zones with listings behind them, in table order', () => {
    const listings = [listing('306'), listing('1')];
    expect(getAvailableZones(listings).map((z) => z.id)).toEqual(['lower-box', 'upper-out-infield']);
  });

  it('omits sections with no zone', () => {
    expect(getAvailableZones([listing('996')])).toEqual([]);
  });
});
```

`listing(sectionId)` is a local helper returning `{ sectionId } as Listing`.

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/app/seatMap/model/zones.test.ts`
Expected: FAIL — cannot resolve `./zones`.

- [ ] **Step 3: Implement `zones.ts`**

`ZONES` in table order (see Global Constraints). `getZone` parses `parseInt(sectionId, 10)` and matches the three ranges; for a non-numeric id, fall back to the name patterns currently in `getZoneName` (`createManifestSeatMapModel.ts:48`) — `vip|suite|premium|club` → `club-reserved`, `field|floor|pit` → `lower-box`, `mezzanine|loge|terrace|upper|bleacher|nosebleed` → `upper-out-infield` — and `undefined` otherwise. The hash-to-a-tier fallback is dropped: a section with no recognizable zone has no zone.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/app/seatMap/model/zones.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/model/zones.ts src/app/seatMap/model/zones.test.ts
git commit -m "Add the zone table"
```

---

### Task 2: Zone ids flow through the generator and the palette

**Files:**
- Modify: `src/app/seatMap/config/themes.ts` (`ZONE_TIER_COLORS`, `getZoneColor`)
- Modify: `src/app/seatMap/mock/createManifestSeatMapModel.ts` (`getZoneName`, line ~611)
- Test: `src/app/seatMap/mock/createManifestSeatMapModel.test.ts`

**Interfaces:**
- Consumes: `ZONES`, `getZone` from Task 1.
- Produces: `SectionConfig.zone` now holds a zone id (`'lower-box'`), still typed `string`. `getZoneColor(zoneName: string): string` signature unchanged.

- [ ] **Step 1: Write the failing test**

```ts
describe('createManifestSeatMapModel zones', () => {
  it('assigns zone ids to sections', () => {
    const model = createManifestSeatMapModel();
    const byId = new Map(model.sections.map((s) => [s.sectionId, s.zone]));
    expect(byId.get('1')).toBe('lower-box');
    expect(byId.get('204')).toBe('club-reserved');
    expect(byId.get('306')).toBe('upper-out-infield');
    expect(byId.get('996')).toBeUndefined();
  });

  it('paints every zone id with its table color', () => {
    for (const zone of ZONES) expect(getZoneColor(zone.id)).toBe(zone.color);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/app/seatMap/mock/createManifestSeatMapModel.test.ts`
Expected: FAIL — section `1` is `tier-1-primary`.

- [ ] **Step 3: Replace the tier slug with the zone id**

Delete `getZoneName` and `hashString`'s use by it in `createManifestSeatMapModel.ts`; set `zone: getZone(sectionId)?.id` at the `zone:` property (line ~611). In `themes.ts`, delete `ZONE_TIER_COLORS` and the suffix-stripping branch; `getZoneColor` looks up `ZONES` by id and keeps its existing `FALLBACK_HUES` hash branch for anything unrecognized.

- [ ] **Step 4: Verify the map still paints**

Run: `npx vitest run && npm run typecheck`
Expected: PASS. Then `npm run dev` and confirm the venue still shows three zone colors — this is the one step where a silent regression would be invisible to tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/config/themes.ts src/app/seatMap/mock/createManifestSeatMapModel.ts src/app/seatMap/mock/createManifestSeatMapModel.test.ts
git commit -m "Paint sections from the zone table"
```

---

### Task 3: Generate the three missing perks

**Files:**
- Modify: `src/app/seatMap/mock/createManifestSeatMapModel.ts` (`createListingFromGroup`, lines 462–507)
- Test: `src/app/seatMap/mock/createManifestSeatMapModel.test.ts`

**Interfaces:**
- Consumes: `getZone` from Task 1.
- Produces: listings carrying any of the six `Perk` values.

- [ ] **Step 1: Write the failing tests**

```ts
describe('createManifestSeatMapModel perks', () => {
  const model = createManifestSeatMapModel();

  it.each<Perk>(['aisle', 'front_of_section', 'ada_accessible', 'food_and_drink', 'super_seller', 'vip'])(
    'puts %s on at least one listing',
    (perk) => {
      expect(model.listings.some((l) => l.perks.includes(perk))).toBe(true);
    },
  );

  it('leaves every zone with listings behind it', () => {
    for (const zone of ZONES) {
      expect(model.listings.some((l) => getZone(l.sectionId)?.id === zone.id)).toBe(true);
    }
  });

  it('keeps the rng draw order stable', () => {
    const first = model.listings[0]!;
    expect({ id: first.listingId, price: first.price, dealScore: first.dealScore }).toEqual(PINNED_FIRST_LISTING);
  });
});
```

`PINNED_FIRST_LISTING` is captured from the current build in Step 3 and written into the test as a literal — it guards against a future change reordering the draws.

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/app/seatMap/mock/createManifestSeatMapModel.test.ts`
Expected: FAIL on `ada_accessible`, `super_seller`, `vip`.

- [ ] **Step 3: Add the three perks after the last existing draw**

In `createListingFromGroup`, after the `dealScore` assignment and before the `Listing` object literal, push onto the existing `perks` array: `super_seller` at `rng.random() < 0.2`, `vip` at `rng.random() < 0.15`, and `ada_accessible` when `sectionId` is in a module-level `ADA_SECTION_IDS` set of about a dozen ids drawn from across all three zones. Order matters: these draws must come after `dealScore`'s `rng.random()`.

Before writing the literal in Step 1, read the pinned values off the built model (a one-off `console.log` or a temporarily-failing assertion) so `PINNED_FIRST_LISTING` records the *current* price and deal score, proving they didn't move.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/app/seatMap/mock/createManifestSeatMapModel.test.ts`
Expected: PASS, including the aisle tests already in this file.

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/mock/createManifestSeatMapModel.ts src/app/seatMap/mock/createManifestSeatMapModel.test.ts
git commit -m "Generate all six listing perks"
```

---

### Task 4: The pure filter predicate

**Files:**
- Modify: `src/app/seatMap/behavior/rules.ts`
- Test: `src/app/seatMap/behavior/rules.test.ts`

**Interfaces:**
- Consumes: `getZone` from Task 1.
- Produces: `export interface ListingFilters { quantity: number; perks: Set<Perk>; zones: Set<string> }` and `export function matchesListingFilters(listing: Listing, filters: ListingFilters): boolean`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('matchesListingFilters', () => {
  const base = { quantity: 1, perks: new Set<Perk>(), zones: new Set<string>() };
  const l = (over: Partial<Listing>) => ({ sectionId: '1', perks: [], quantityAvailable: 4, ...over }) as Listing;

  it('treats empty sets as no constraint', () => {
    expect(matchesListingFilters(l({}), base)).toBe(true);
  });

  it('requires every selected perk', () => {
    const filters = { ...base, perks: new Set<Perk>(['aisle', 'vip']) };
    expect(matchesListingFilters(l({ perks: ['aisle', 'vip'] }), filters)).toBe(true);
    expect(matchesListingFilters(l({ perks: ['aisle'] }), filters)).toBe(false);
  });

  it('accepts any selected zone', () => {
    const filters = { ...base, zones: new Set(['lower-box', 'club-reserved']) };
    expect(matchesListingFilters(l({ sectionId: '204' }), filters)).toBe(true);
    expect(matchesListingFilters(l({ sectionId: '306' }), filters)).toBe(false);
  });

  it('excludes a listing whose section has no zone when zones are selected', () => {
    const filters = { ...base, zones: new Set(['lower-box']) };
    expect(matchesListingFilters(l({ sectionId: '996' }), filters)).toBe(false);
  });

  it('composes with quantity', () => {
    expect(matchesListingFilters(l({ quantityAvailable: 2 }), { ...base, quantity: 4 })).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/app/seatMap/behavior/rules.test.ts`
Expected: FAIL — `matchesListingFilters` is not exported.

- [ ] **Step 3: Implement `matchesListingFilters` in `rules.ts`**

The three clauses from the spec's §4, ANDed. Resolve the zone with `getZone(listing.sectionId)?.id`, and treat a missing zone as not matching any selected zone.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/app/seatMap/behavior/rules.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/behavior/rules.ts src/app/seatMap/behavior/rules.test.ts
git commit -m "Add the listing filter predicate"
```

---

### Task 5: Filter state in the view-state hook

**Files:**
- Modify: `src/app/seatMap/state/useSeatMapPrototypeViewState.ts` (lines 41–52, 220–241)

**Interfaces:**
- Consumes: `matchesListingFilters`, `ListingFilters` (Task 4); `getAvailableZones`, `Zone` (Task 1).
- Produces, added to the hook's return value: `perkFilter: Set<Perk>`, `zoneFilter: Set<string>`, `togglePerk(perk: Perk): void`, `toggleZone(zoneId: string): void`, `clearFilters(): void`, `availablePerks: Perk[]`, `availableZones: Zone[]`, `hasActiveFilters: boolean`.

- [ ] **Step 1: Add the state and the derived options**

Two `useState<Set<…>>` beside `quantityFilter`. `togglePerk` / `toggleZone` replace the set with a new one (never mutate — the memo chain depends on identity). `availablePerks` is a `useMemo` over `model.listings` returning the perks present, in `PERK_LABELS` key order; `availableZones` calls `getAvailableZones(model.listings)`. Both read the **unfiltered** `model.listings`, so the menus don't shrink as the buyer narrows. `hasActiveFilters` is `perkFilter.size > 0 || zoneFilter.size > 0 || quantityFilter !== 2`.

- [ ] **Step 2: Route `matchesFilters` through the predicate**

Replace the quantity comparison in `matchesFilters` (line 50) with `matchesListingFilters(listing, { quantity: quantityFilter, perks: perkFilter, zones: zoneFilter })`, keeping the `decisionPredicates.every(…)` clause and adding the two sets to the `useCallback` deps.

- [ ] **Step 3: Add `clearFilters` and extend `resetViewState`**

`clearFilters` sets both sets to new empty sets and `quantityFilter` to 2. `resetViewState` (line 220) calls it instead of setting quantity directly.

- [ ] **Step 4: Verify the existing behavior still holds**

Run: `npx vitest run && npm run typecheck`
Expected: PASS. The effect at line ~98 that clears a filtered-out selected listing now also covers perk and zone changes — confirm in the browser that selecting a listing and then checking a perk that excludes it returns to the listings view (Review Focus #2).

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/state/useSeatMapPrototypeViewState.ts
git commit -m "Hold perk and zone filters in the view state"
```

---

### Task 6: `FilterDropdown`

**Files:**
- Create: `src/app/components/chrome/FilterDropdown.tsx`

**Interfaces:**
- Produces: `Popover` / `PopoverTrigger` / `PopoverContent` (the primitive) and `FilterDropdown` (the chip wrapper), with props `{ label: string; selectedLabels: string[]; children: ReactNode; className?: string }`.

- [ ] **Step 1: Build the primitive**

`<Popover open onOpenChange>` holds the pair in context; `PopoverTrigger` renders its child and measures it with `getBoundingClientRect`; `PopoverContent` renders through `createPortal` into `document.body` at `position: fixed`, left-aligned to the trigger with a 4px gap below it. Always opens downward. Closes on outside `pointerdown`, on `Escape`, and on a second trigger click. `aria-expanded` and `aria-haspopup="dialog"` on the trigger; `role="dialog"` on the panel, labelled by its heading. Do not generalize the anchoring or `max-h` beyond this — see the spec's §5 on why the API shape, not the implementation, is the thing being kept portable.

- [ ] **Step 2: Build the chip wrapper**

`FilterDropdown` owns the open state and composes the primitive. The trigger reuses `FilterChips`'s `SELECT_CHIP` class and `SelectChevron`, deriving its text from `selectedLabels` per the spec's §7: empty → `label`; one → `selectedLabels[0]` with `truncate`; more → `${label} (${selectedLabels.length})`. The caller passes the labels of what's selected, so the wrapper never has to look options up. An active chip takes the teal treatment — `border-[#086E88] bg-[#DAFAFB] text-[#086E88]`. The panel is white, 8px radius, shadowed, `max-h-[480px]` with internal scroll.

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: PASS. Visual verification happens in Task 8, when it has content and a trigger.

- [ ] **Step 4: Commit**

```bash
git add src/app/components/chrome/FilterDropdown.tsx
git commit -m "Add the filter dropdown"
```

---

### Task 7: The shared filter lists

**Files:**
- Create: `src/app/components/chrome/FilterLists.tsx`
- Modify: `src/app/components/chrome/FilterSheet.tsx` (remove `CheckboxRow`, `PERK_FILTERS`)
- Modify: `src/app/components/ticketDetail/TicketDetailPerks.tsx` (export the metadata)

**Interfaces:**
- Consumes: `ZONES` / `Zone` (Task 1); `PERK_LABELS` from `behavior/utils`; `PERK_ICONS` and `PERK_DESCRIPTIONS`, newly exported from `TicketDetailPerks.tsx`.
- Produces: `CheckboxRow`, `PerkFilterList({ perks, selected, onToggle })`, `ZoneFilterList({ zones, selected, onToggle })`.

- [ ] **Step 1: Export the perk metadata**

Add `export` to `PERK_ICONS` and `PERK_DESCRIPTIONS` in `TicketDetailPerks.tsx`. They stay there — no third home for perk metadata, and `PERK_LABELS` does not move. Note `PERK_DESCRIPTIONS` is currently `Record<Exclude<Perk, 'aisle'>, string>`; add the aisle description ("Easy in-and-out on the end of a row.", from the sheet's deleted `PERK_FILTERS`) and widen it to `Record<Perk, string>`, then simplify `getPerkDescription` accordingly.

- [ ] **Step 2: Move `CheckboxRow` and write the two lists**

`CheckboxRow` moves verbatim from `FilterSheet.tsx` into `FilterLists.tsx` and gains the icon slot the Figma shows between the box and the label. `PerkFilterList` maps `perks` to rows with `PERK_ICONS`, `PERK_LABELS` and `PERK_DESCRIPTIONS`. `ZoneFilterList` renders a full-width pill per zone: 1px `border-line`, 4px radius, a 20px dot filled from `zone.color`, then `zone.label`; selected is `border-[#086E88] bg-[#DAFAFB] text-[#086E88]`; `role="checkbox"` with `aria-checked`.

The dot color comes from the `Zone`, never from the map's current paint — so it stays right under the `branded` and `deal` themes (Review Focus #5).

- [ ] **Step 3: Point the sheet at the shared row**

`FilterSheet.tsx` imports `CheckboxRow` from `FilterLists` and deletes its local copy and its `PERK_FILTERS` array. Its Premium Perks section stays visually identical for now; Task 9 makes it live.

- [ ] **Step 4: Verify**

Run: `npx vitest run && npm run typecheck`
Expected: PASS. In the browser, the ticket detail page's perk rows and the mobile sheet's perk checkboxes should look unchanged.

- [ ] **Step 5: Commit**

```bash
git add src/app/components/chrome/FilterLists.tsx src/app/components/chrome/FilterSheet.tsx src/app/components/ticketDetail/TicketDetailPerks.tsx
git commit -m "Share the perk and zone filter rows"
```

---

### Task 8: Wire the desktop chips

**Files:**
- Modify: `src/app/components/chrome/FilterChips.tsx`
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx` (the two `FilterChips` call sites, ~418 and ~577)

**Interfaces:**
- Consumes: `FilterDropdown` (Task 6); `PerkFilterList`, `ZoneFilterList` (Task 7); the hook's filter state (Task 5).
- Produces: `FilterChipsProps` gains `perkFilter`, `zoneFilter`, `onTogglePerk`, `onToggleZone`, `availablePerks`, `availableZones`.

- [ ] **Step 1: Replace the two static chips**

Swap `<StaticChip label="Perks">` and `<StaticChip label="Zones">` for `FilterDropdown`s holding `PerkFilterList` and `ZoneFilterList`. Keep the existing desktop/mobile split: Perks stays `{!isMobile && …}`, Zones renders in both variants — but on mobile the Zones chip is a plain button that calls a new `onOpenZones` prop rather than opening a dropdown (Task 9 hosts that sheet). `StaticChip` survives for the Price chip.

- [ ] **Step 2: Pass the state through both call sites**

`SeatMapRoot` forwards the hook's `perkFilter`, `zoneFilter`, `togglePerk`, `toggleZone`, `availablePerks` and `availableZones` to both `FilterChips` instances.

- [ ] **Step 3: Verify in the browser**

Run: `npm run dev`
Expected: on desktop, clicking Perks or Zones opens an anchored panel that overlaps the map without being clipped by the sidebar's rounded corner; checking an option narrows the list and paints the excluded sections gray; the chip label becomes the option's name, then `Perks (2)`; Escape and an outside click both dismiss. Check all four routes — `/`, `/model-b`, `/off` — since the filters belong to every model.

- [ ] **Step 4: Commit**

```bash
git add src/app/components/chrome/FilterChips.tsx src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "Open the perk and zone menus from the filter row"
```

---

### Task 9: Mobile sheets

**Files:**
- Modify: `src/app/components/chrome/FilterSheet.tsx`
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx` (sheet hosting, ~660)

**Interfaces:**
- Consumes: the lists (Task 7), the hook's filter state (Task 5), `onOpenZones` (Task 8).
- Produces: `FilterSheetProps` gains `mode?: 'all' | 'zones'`, `resultCount: number`, and the filter props.

- [ ] **Step 1: Add the `mode` prop**

`mode="zones"` renders the title "Zones" and `ZoneFilterList` alone. `mode="all"` (the default) renders today's sections plus a live `PerkFilterList` and a new Zones section. One component, one phase machine — do not add a second sheet file.

- [ ] **Step 2: Make the CTA bar report the count**

The primary button reads `View ${resultCount} Results`. `Reset` calls `clearFilters()` and resets sort to `'price'`.

- [ ] **Step 3: Host the zone sheet**

`SeatMapRoot` adds `isZoneSheetOpen` state, passes `onOpenZones` to the mobile `FilterChips`, and renders a second `FilterSheet` with `mode="zones"`. `resultCount` is `viewState.listings.length` for both.

- [ ] **Step 4: Verify in the browser**

Run: `npm run dev` at a mobile viewport.
Expected: the Zones chip opens a bottom sheet titled "Zones" with the same enter/exit motion as All Filters; All Filters shows live perks and a Zones section; both CTA bars count down as options are checked; Reset clears everything.

- [ ] **Step 5: Commit**

```bash
git add src/app/components/chrome/FilterSheet.tsx src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "Filter perks and zones from the mobile sheets"
```

---

### Task 10: Empty state

**Files:**
- Modify: `src/app/components/ListingsPanel.tsx` (lines 202–209)
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx` (pass `onClearFilters` and `hasActiveFilters` to both `ListingsPanel` call sites)

**Interfaces:**
- Consumes: `clearFilters`, `hasActiveFilters` (Task 5).
- Produces: `ListingsPanelProps` gains `onClearFilters?: () => void` and `hasActiveFilters?: boolean`.

- [ ] **Step 1: Add the filtered-empty branch**

Ahead of the existing `rankIndex` / `selection.sectionId` branches, when `hasActiveFilters` is true show "No tickets match these filters." with a "Clear filters" button calling `onClearFilters`. The existing three messages stay for the cases they already cover.

- [ ] **Step 2: Verify in the browser**

Run: `npm run dev`
Expected: checking two perks that can't co-occur (VIP and Accessible) empties the list, shows the message and the button, and the button restores everything including quantity.

- [ ] **Step 3: Commit**

```bash
git add src/app/components/ListingsPanel.tsx src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "Offer a way out when filters empty the list"
```

---

### Task 11: Model B

**Files:**
- Modify: `src/app/seatMap/decisionTree/useDecisionTree.ts` (return block, ~140)
- Modify: `src/app/seatMap/decisionTree/tree.ts` (`perkCount` line 25, `premium-perks` lines 105–119)
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx` (filter callbacks)
- Test: `src/app/seatMap/decisionTree/ranking.test.ts`

**Interfaces:**
- Consumes: `togglePerk` / `toggleZone` / `clearFilters` (Task 5).
- Produces: `reset` added to `useDecisionTree`'s return value.

- [ ] **Step 1: Write the failing test**

```ts
describe('premium-perks', () => {
  const question = DECISION_QUESTION_BY_ID['premium-perks']!;

  it('ignores super_seller and ada_accessible', () => {
    expect(question.filter(listing({ perks: ['super_seller'] }))).toBe(false);
    expect(question.filter(listing({ perks: ['ada_accessible'] }))).toBe(false);
    expect(question.filter(listing({ perks: ['aisle'] }))).toBe(true);
  });

  it('ranks by location perks only', () => {
    const seller = listing({ perks: ['aisle', 'super_seller'], dealScore: 5 });
    const located = listing({ perks: ['aisle', 'vip'], dealScore: 5 });
    expect(question.rank!(located)).toBeGreaterThan(question.rank!(seller));
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/app/seatMap/decisionTree/ranking.test.ts`
Expected: FAIL — `super_seller` currently counts.

- [ ] **Step 3: Narrow `perkCount` to location perks**

`const LOCATION_PERKS: Perk[] = ['front_of_section', 'aisle', 'vip', 'food_and_drink']`; `perkCount` counts only those, and `premium-perks`'s `filter` becomes `perkCount(l) > 0`. `rank` and `reason` are unchanged — they already call `perkCount`.

- [ ] **Step 4: Dismiss the question when filters change**

Export the existing `reset` from `useDecisionTree`'s return object (it is already defined at line 42). In `SeatMapRoot`, wrap the three filter callbacks passed to the chips and sheets so each calls `decision.reset()` before the hook's own setter. Wrapping the *callbacks* rather than watching filter state in an effect is what makes "changing a filter resets, opening a menu doesn't" true, and it means `clearFilters()` can't trigger a second reset (Review Focus #3).

- [ ] **Step 5: Verify**

Run: `npx vitest run && npm run typecheck`
Expected: PASS. In the browser on `/model-b`: answer a question, then check a perk — the decision panel returns to unanswered, the sort control unlocks from "Best Match", and the perk stays checked.

- [ ] **Step 6: Commit**

```bash
git add src/app/seatMap/decisionTree/ src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "Let an explicit filter supersede a best-match answer"
```

---

### Task 12: Document the filters

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Record the behavior**

Under Architecture Notes: perks and zones are multi-select filters in the shared filter row, available in every comparison model, applied inside `useSeatMapPrototypeViewState` through `matchesListingFilters` alongside quantity. Perks AND, zones OR. Zone id, label and color come from `model/zones.ts`; `SectionConfig.zone` holds a zone id and `getZoneColor` reads the same table. Changing a perk or zone resets an active model-B answer. Under Accuracy Notes: Perks and Zones are no longer static chips, and there is no `tier-N-primary` zone slug.

`INTERACTION.md` and `PROJECT.md` are deliberately left for later — the spec defers them until the behavior settles.

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "Document the perk and zone filters"
```
