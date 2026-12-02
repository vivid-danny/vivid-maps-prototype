# Real Perks and Zones Filters

Date: 2026-12-02
Status: awaiting approval

## Intent

The filter row currently renders Price, Perks and Zones as static, non-interactive
chips (`StaticChip` in `FilterChips.tsx`). This work makes **Perks** and **Zones**
real: each opens a multi-select menu whose options are derived from the listing
data, and each narrows the list, the pins, the seat assignments and the section
paint through the same single filter path the quantity picker already uses.

Price stays static — out of scope.

### Why

Model B's decision tree answers plain-language questions and re-ranks results, but
the explicit filters beside it are decoration. A buyer who already knows they want
an aisle seat in the Club Reserved zone has no way to say so, and the decision tree
is the wrong instrument for a buyer who knows exactly what they want. Making these
two filters real also gives the decision tree something coherent to sit next to:
both narrow the same `matchesFilters` definition, so "what's on offer" has one
meaning no matter which surface the buyer used.

### Goals

- Perks and Zones are multi-select filters, available in **every** comparison model
  — A, B and off. They belong to the shared filter row, not to Model B.
- The options in each menu come from the data. A perk or zone with no listings
  behind it does not appear.
- Filtering behaves exactly as the quantity picker does: sections whose surviving
  listings drop to zero paint as unavailable, pins disappear, the list shortens,
  and a selected listing that gets filtered out clears back to the listings view.
- Desktop uses anchored dropdowns; mobile uses bottom sheets. Both follow the
  production Figma.

### Non-goals

- Price filtering.
- Persisting filter state to the URL or to localStorage. Quantity doesn't persist
  either, and `?theme=` already demonstrates the bug a stored value that disagrees
  with the URL creates.
- Adopting production's "Features" taxonomy (On Sale, Recently Viewed, Instant
  Delivery, Club Seats, Suites, Family/Non-Alcoholic). Decided: keep the
  prototype's six `Perk` values, which the ticket detail page and listing-row
  badges already consume.
- A real Camden Yards zone map. Three named zones is what the current section-range
  buckets and palette support.
- Per-option result counts, disabled rows, and a per-dropdown Clear button. The
  empty state (§10) covers the case these would serve.
- Adopting a UI component library. Considered and declined — see §5. The honest
  trigger to revisit is a React 19 upgrade undertaken for some other reason.

### Anti-goals

- A menu that offers options which return nothing. The point of the work is that
  the filters are honest about the inventory.
- Perk or zone state living anywhere other than the one filter path. Nothing
  downstream may re-derive what's available.
- New global state plumbing. `useSeatMapPrototypeViewState` already owns
  `quantityFilter`; these filters live beside it.
- New files for seams that don't exist yet. Four new files, not ten — see
  §12.

## Constraints

- **No popover or dropdown primitive exists** in `src/app`. Every chip in the
  prototype is a styled `<div>` with a transparent native `<select>` laid over it,
  which works only for single-select. The dropdown is new code.
- **The desktop dropdown must escape an `overflow-hidden` ancestor.** The listings
  sidebar is `rounded-lg overflow-hidden` (`SeatMapRoot.tsx`, the 40%-width
  column), and the Figma shows the 400px perks dropdown overlapping the map. An
  absolutely-positioned panel inside the chip row would be clipped at the sidebar
  edge.
- **Zones are not in the data.** `getZoneName()`
  (`mock/createManifestSeatMapModel.ts:48`) derives slugs like `tier-1-primary`
  from the section number; `getZoneColor()` (`config/themes.ts:32`) strips the
  `-primary|-secondary|-tertiary` suffix before looking up a color, so the sub-tier
  is vestigial — it has never affected anything. `Listing` has no zone field and
  `public/manifest.json` carries none.
- **Three of six perks are never generated.** The generator assigns only
  `front_of_section` (row 1), `aisle` (computed from seat number) and
  `food_and_drink` (10% random). `ada_accessible`, `super_seller` and `vip` exist
  as types with labels, descriptions and icons but never land on a listing.
- **Zone color is theme-dependent.** Only the `zone` theme (the default) paints by
  zone; `branded` paints every section one pink and `deal` paints by the cheapest
  listing's deal score. The zone menu's color dots must come from the zone table,
  not from whatever the map happens to be painting.
- Sections `996`, `998` and `1000` carry no rows in the manifest — `996` is
  essentially the field outline (469 points). No listings attach, so
  `useFeatureState` already marks them unavailable and they paint gray. They
  resolve to no zone and never appear in the menu.

## Approaches

Three ways to build the desktop menus were considered.

1. **Anchored dropdown panels** — one small shared component, used by both chips.
   New interaction code (anchoring, click-outside, Escape), but it is the only
   option that supports multi-select and it matches the Figma.
2. **Desktop reuses the mobile All Filters sheet** — almost no new UI, since the
   sheet already renders perk checkboxes. Rejected: a chip labeled "Zones" opening
   a panel that also contains sort, quantity and price is imprecise, and the sheet
   is shaped for a mobile bottom edge.
3. **Single-select native `<select>` per chip** — zero new UI, perfectly consistent
   with the existing chip pattern. Rejected: "Aisle **and** Food & Drink" becomes
   impossible, and it would contradict the All Filters sheet's checkbox list.

**Chosen: 1.** Confirmed by the user and by the Figma, which shows an anchored
dropdown for both Perks and Zones.

A fourth possibility surfaced while reading the Figma: the Production Page file
shows Zones as a *persistent 186px side panel* between the listings and the map.
The 2026-Projects file explores both, side by side — "Zone Filters in Panel" vs
"Zone Filters in Dropdown" — and the user selected the dropdown. The panel is not
built.

## Design

### 1. The zone table

A new module, `src/app/seatMap/model/zones.ts`, is the single source of truth:

```ts
export interface Zone {
  id: string;      // also the value stored on SectionConfig.zone
  label: string;   // buyer-facing
  color: string;   // the dot in the menu, and the section fill under the zone theme
}

export const ZONES: Zone[];
export function getZone(sectionId: string): Zone | undefined;
export function getAvailableZones(listings: Listing[]): Zone[];
```

| Zone id | Label | Color | Sections |
|---|---|---|---|
| `lower-box` | Lower Box | `#D45196` | 1–98 (85) |
| `club-reserved` | Club Reserved | `#30C096` | 200–299 (36) |
| `upper-out-infield` | Upper Out/Infield | `#4C85D0` | 300–400 (42) |

Sections 996, 998 and 1000 return `undefined` — there is no `unknown` zone member
to exclude from menus, which removes a small piece of ceremony.

**Zone ids stay plain strings.** `SectionConfig.zone` keeps its `string` type and
`getZoneColor(zoneName: string)` keeps its signature, now reading `ZONES` with its
hashed-fallback branch intact. That means `paintExpressions.ts` and `SeatMapRoot`'s
`zoneColorBySectionId` need no change at all — only the *values* flowing through
them change, from `tier-1-primary` to `lower-box`. `ZONE_TIER_COLORS` and the
`-primary|-secondary|-tertiary` suffix go away; nothing depended on them.

**Builder's call:** `Listing` does not gain a `zone` field. The predicate resolves
`getZone(listing.sectionId)`, a pure function of data the listing already carries.
A denormalized field would create a second place for zone to be wrong.

### 2. Generating all six perks

In `createManifestSeatMapModel.ts`, beside the existing three: `super_seller` and
`vip` at flat seeded rates, and `ada_accessible` for listings in a fixed list of
section ids. No location-correlation tuning — a prototype doesn't need it, and the
only hard requirement is that every menu option has listings behind it.

**The draw order must not be disturbed.** `createListing` draws `food_and_drink`
at line 482 and then `dealScore` at line 488 from the same `rng`; new perk draws
must come after *every* existing draw in the function, not after the perk block, or
every price and deal score in the venue shifts. A regression test pins a handful of
known `listingId` → `price` / `dealScore` pairs so this can't break silently.

### 3. Deriving the options

- Zones: `getAvailableZones(listings)` in `zones.ts`.
- Perks: a `useMemo` in the view-state hook over `model.listings`, in `PERK_LABELS`
  order. It is three lines and has one caller; it does not need a module.

Both read the **unfiltered** `model.listings`, so the menus don't shrink as the
buyer narrows. A perk or zone with zero listings in the venue never appears; one
that merely has zero listings *right now* stays visible and selectable, as
production does.

### 4. Filter state and the predicate

`useSeatMapPrototypeViewState` gains two pieces of state beside `quantityFilter`:

```ts
const [perkFilter, setPerkFilter] = useState<Set<Perk>>(() => new Set());
const [zoneFilter, setZoneFilter] = useState<Set<string>>(() => new Set());
```

The comparison itself moves out of the hook into `behavior/rules.ts` (which already
has `rules.test.ts`) as a pure function, so it can be tested without rendering:

```ts
export interface ListingFilters { quantity: number; perks: Set<Perk>; zones: Set<string>; }
export function matchesListingFilters(listing: Listing, f: ListingFilters): boolean;
```

```ts
listing.quantityAvailable >= f.quantity
  && (f.perks.size === 0 || [...f.perks].every((p) => listing.perks.includes(p)))
  && (f.zones.size === 0 || f.zones.has(getZone(listing.sectionId)?.id ?? ''))
```

The hook's `matchesFilters` becomes that call plus `decisionPredicates.every(…)`.

**Builder's call — perks are AND, zones are OR.** Two perks means "has both":
checking Aisle and Food & Drink asks for a listing that is both, which is what a
feature checklist means. Two zones means "in either": zones are mutually
exclusive, so AND would always return nothing. The empty set means no constraint in
both cases.

Everything downstream is already correct by construction: `listings`,
`listingsBySection`, `visualSeatAssignments`, `pinsBySection` and the
selected-listing-cleared effect all read from `matchesFilters`, and
`useFeatureState` paints a section unavailable when its listing list empties.

A single `clearFilters()` on the hook resets perks, zones and quantity; the mobile
sheet's Reset and the empty state's action both call it. `resetViewState` calls it
too.

### 5. `FilterDropdown` (desktop)

New: `src/app/components/chrome/FilterDropdown.tsx`, holding two layers:

```tsx
// Layer 1 — the primitive. Popover-shaped, deliberately.
<Popover open={open} onOpenChange={setOpen}>
  <PopoverTrigger>{/* any element */}</PopoverTrigger>
  <PopoverContent>{/* portalled, anchored */}</PopoverContent>
</Popover>

// Layer 2 — the chip convenience wrapper, the only thing FilterChips uses.
<FilterDropdown label="Zones" selectedCount={2}>
  <ZoneFilterList … />
</FilterDropdown>
```

`FilterDropdown` composes the primitive and owns the chip's label and active
styling, so those live with the thing that controls them rather than being threaded
back through `FilterChips`.

**The primitive's API must match a standard popover's shape**: a trigger element, a
separately-rendered anchored content panel, and `open` / `onOpenChange` controlled
from outside — not a `renderPanel` callback, not open state hidden inside the
component, not a single component that takes both chip props and panel content at
one level. Evaluated and declined for now: `@ui-sdk/react` (vercel-labs/ui) ships
exactly this as `Popover`, is genuinely unstyled and documents Tailwind 4 and Vite,
but it requires React 19 (we are on 18.3.1) and is explicitly beta. Keeping the
primitive's API Popover-shaped means that swap, if it ever happens, is a mechanical
change inside this one file rather than a rewrite of both chips. It costs nothing
today — this is the natural shape for the component anyway.

- Panel rendered through a portal at the app root, positioned from the trigger's
  `getBoundingClientRect`. This is forced by the sidebar's `overflow-hidden`, not
  chosen; the same reason `FilterSheet` is hosted at the root.
- Always opens downward. The chip row sits near the top of the sidebar and the
  tallest panel (~480px) fits; flip-above logic isn't needed.
- Closes on outside pointerdown, on Escape, and on a second click of its trigger.
  `aria-expanded` and `aria-haspopup="dialog"` on the trigger, `role="dialog"` on
  the panel, labelled by its heading.
- Selections apply immediately — no Apply button. The buyer sees the map narrow
  while the menu is open, which is the whole point of the map being the hero.

### 6. Menu content

One new file, `src/app/components/chrome/FilterLists.tsx`, holding both lists and
the `CheckboxRow` that moves out of `FilterSheet.tsx`. Both lists are used by the
desktop dropdown and the mobile sheet, so there is one definition of each row.

**`PerkFilterList`** — production's checkbox row: 20px box (pink `#CE3197` when
checked), lucide icon, bold label, Small/Regular description beneath, aligned to
the label. `PERK_ICONS` and `PERK_DESCRIPTIONS` are already written in
`ticketDetail/TicketDetailPerks.tsx` and are simply exported from there rather than
moved — no third home for perk metadata, no import churn for `PERK_LABELS`, which
stays in `behavior/utils.ts`. The sheet's hardcoded `PERK_FILTERS` array is
deleted.

**`ZoneFilterList`** — production's zone pill: a full-width row, 1px `line` border,
4px radius, a color dot from `ZONES`, then the label. Selected is the teal the
sheet's pills already use — `#DAFAFB` fill on a `#086E88` border and label.
`role="checkbox"` with `aria-checked`, since these are multi-select.

### 7. Chip labels and the filter row

The Perks and Zones chips become `FilterDropdown` triggers that report their state,
following production:

- none selected → "Perks" / "Zones"
- one selected → that option's label, with `truncate` (CSS only — no text
  measurement, no fallback branching)
- more than one → "Perks (2)" / "Zones (3)"

An active chip takes the same teal treatment as the selected pills, so the row
shows at a glance that something is narrowing the map.

The Zones chip currently renders on mobile and desktop; Perks is desktop-only
(`{!isMobile && <StaticChip label="Perks" …>}`). **Builder's call:** keep that
split. Mobile reaches perks through All Filters, as the Figma shows, and the mobile
row is already horizontally scrolling.

### 8. Mobile

`FilterSheet` gains a `mode: 'all' | 'zones'` prop and a title derived from it.
It already owns the 4-phase enter/exit machine, the backdrop, the header and the
CTA bar; a second sheet component would mean refactoring working animation code for
no user-visible gain.

- `mode="zones"` renders the "Zones" title and `ZoneFilterList` alone — the
  Figma's dedicated zone sheet. The Zones chip opens it on mobile.
- `mode="all"` renders today's All Filters plus a live `PerkFilterList` and a new
  Zones section.
- Both CTA bars read **"View N Results"**, N being the current filtered listing
  count — the Figma shows a live count, and the current bare "View Results" loses
  the one piece of feedback that tells a buyer whether their filters went too far.
- `Reset` calls `clearFilters()` and resets sort.

### 9. Model B

Decided with the user: **a Best Match answer is itself a set of filters**, so the
two surfaces must not both claim to own the narrowing.

- Changing a perk or zone selection while a decision question is active
  **dismisses and resets the question**. The decision panel returns to its
  unanswered state and `rankIndex` ordering falls away. The buyer's perk and zone
  selections survive untouched — they are what the buyer just asked for.
- `useDecisionTree` already has a `reset()` (line 47) and already exposes
  `hasActiveQuestion`; `reset` only needs adding to the returned object. And
  because the sort lock is derived from the active question rather than stored,
  unlocking sort needs no bookkeeping — it falls out for free.
- **Builder's call:** the reset fires on a *change* to perks or zones, not on
  merely opening a menu, so a buyer can look without losing their answer.
- `decisionPredicates` stays in `matchesFilters` — it is still the mechanism — but
  in practice the two sets are never both non-empty.

#### The premium-perks question

`tree.ts:131` ranks by `perkCount(l) * 10 + l.dealScore` and filters on
`l.perks.length > 0`. Generating three more perks would let a seller trait lead
that ranking. In scope: `perkCount` counts **location** perks only —
`front_of_section`, `aisle`, `vip`, `food_and_drink` — and the question's `filter`
tests for at least one of those. `super_seller` and `ada_accessible` stop
participating in the premium-perks question; they remain fully filterable from the
filter row, which is where a buyer who wants them will look. A few lines in
`tree.ts`, plus the `premium-perks` cases in `ranking.test.ts`.

### 10. Empty results

Two filters that compose can empty the list, which the quantity picker alone could
never do. When the filtered list is empty, `ListingsPanel` shows a short message
with a "Clear filters" action calling `clearFilters()`. Today it renders bare gray
text; with filters that can genuinely empty the list, a buyer needs a way out that
doesn't require guessing which filter did it.

This is my call, not the user's — flagged so it can be checked while reading. It is
also the *only* clear affordance: no per-dropdown Clear button, since unchecking
rows works and the empty state covers the stuck case.

**Structurally impossible combinations** — VIP + ADA, for instance — are accepted
and are what the empty state is for. What is not acceptable is a *single* option
that can never return anything, so the generator must guarantee every perk and
every zone has listings behind it.

### 11. Tests

Vitest, alongside the existing `ranking.test.ts` / `rules.test.ts` pattern. Pure
layers only; UI is verified in the browser, per the repo's practice.

- `zones.test.ts` — section id → zone across each range, the three structural
  sections resolving to `undefined`, and `getAvailableZones` omitting a zone with
  no listings.
- `rules.test.ts` — `matchesListingFilters`: perks AND, zones OR, empty set is no
  constraint, composed with quantity.
- `createManifestSeatMapModel.test.ts` — all six perks appear somewhere in the
  venue, every zone has listings, and a handful of pinned `listingId` → `price` /
  `dealScore` pairs guarding the rng draw order.
- `ranking.test.ts` — the premium-perks question ignores `super_seller` and
  `ada_accessible`.

## 12. What's left to the builder

- Dropdown positioning: `getBoundingClientRect` plus a portal. No positioning
  library is in `package.json` and none should be added for this.
- Exact dot size, row height and gaps, from the Figma components
  (`FNLdrhpwkTmLlnkqnx8p9G`, `<zone filters>` `3653:29068`; perks dropdown
  `5085:36221`; mobile zone sheet `5085:36339`).
- The specific sections chosen for ADA inventory, and the exact perk rates, as long
  as they're seeded and every perk appears somewhere.
- Whether `FilterSheet`'s `mode` is a prop or two small wrappers over one body.

## Files touched

Four new files:

```
src/app/seatMap/model/zones.ts                         zone table + getZone + getAvailableZones
src/app/seatMap/model/zones.test.ts
src/app/components/chrome/FilterDropdown.tsx            trigger chip + portalled panel
src/app/components/chrome/FilterLists.tsx               PerkFilterList, ZoneFilterList, CheckboxRow
```

Changed:

```
src/app/seatMap/behavior/rules.ts                      matchesListingFilters
src/app/seatMap/behavior/rules.test.ts
src/app/seatMap/state/useSeatMapPrototypeViewState.ts  filter state, clearFilters, derived options
src/app/seatMap/components/SeatMapRoot.tsx             wiring, sheet mode
src/app/components/chrome/FilterChips.tsx              real triggers
src/app/components/chrome/FilterSheet.tsx              mode prop, live perks, Zones, result count
src/app/components/ListingsPanel.tsx                   empty state + clear filters
src/app/seatMap/mock/createManifestSeatMapModel.ts     all six perks, zone ids
src/app/seatMap/mock/createManifestSeatMapModel.test.ts
src/app/seatMap/config/themes.ts                       getZoneColor reads ZONES
src/app/seatMap/decisionTree/tree.ts                   location-only perkCount
src/app/seatMap/decisionTree/useDecisionTree.ts        expose existing reset()
src/app/seatMap/decisionTree/ranking.test.ts
src/app/components/ticketDetail/TicketDetailPerks.tsx  export PERK_ICONS/PERK_DESCRIPTIONS
CLAUDE.md                                              document the filters
```

`paintExpressions.ts` and `SeatMapRoot`'s `zoneColorBySectionId` are deliberately
untouched — keeping `SectionConfig.zone` a `string` means the map layer doesn't
know the zone ids changed. `INTERACTION.md` and `PROJECT.md` updates are deferred
until the behavior settles in the browser.

## Size

A project, but a smaller one than it first looked. The data layer and the predicate
are small and well-isolated; the dropdown, the two lists and the chip triggers are
the bulk of it. A first review of this doc cut it from ten new files to four, mostly
by refusing shared shells for second callers that don't exist.
