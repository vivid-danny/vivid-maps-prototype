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

### Anti-goals

- A menu that offers options which return nothing. The point of the work is that
  the filters are honest about the inventory.
- Perk or zone state living anywhere other than the one filter path. Nothing
  downstream may re-derive what's available.
- New global state plumbing. `useSeatMapPrototypeViewState` already owns
  `quantityFilter`; these filters live beside it.

## Constraints

- **No popover or dropdown primitive exists** in `src/app`. Every chip in the
  prototype is a styled `<div>` with a transparent native `<select>` laid over it,
  which works only for single-select. The dropdown is new code.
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
  `useFeatureState` already marks them unavailable and they paint gray. They get
  zone id `unknown` and never appear in the menu.

## Approaches

Three ways to build the desktop menus were considered.

1. **Anchored popover panels** — one small shared component, used by both chips.
   ~150 lines of new interaction code (anchoring, click-outside, Escape, focus),
   but it is the only option that supports multi-select and it matches the Figma.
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
export type ZoneId = 'lower-box' | 'club-reserved' | 'upper-out-infield' | 'unknown';

export interface Zone {
  id: ZoneId;
  label: string;   // buyer-facing
  color: string;   // the dot in the menu, and the section fill under the zone theme
}
```

| Zone id | Label | Color | Sections |
|---|---|---|---|
| `lower-box` | Lower Box | `#D45196` | 1–98 (85) |
| `club-reserved` | Club Reserved | `#30C096` | 200–299 (36) |
| `upper-out-infield` | Upper Out/Infield | `#4C85D0` | 300–400 (42) |
| `unknown` | — | `#B99872` | 996, 998, 1000 |

`zones.ts` exports `getZoneId(sectionId)` — the section-range logic lifted out of
`getZoneName()` — and `ZONES_BY_ID`. `unknown` is excluded from the menu and from
`ZONE_OPTIONS`.

`SectionConfig.zone` becomes a `ZoneId` rather than a tier slug. `getZoneColor()`
reads `ZONES_BY_ID`, keeping its hashed-fallback branch for unrecognized values.
`ZONE_TIER_COLORS` and the `-primary|-secondary|-tertiary` suffix go away; nothing
depended on them. The name-pattern branch of `getZoneName()` (VIP/Field/Mezzanine
and friends) is retained inside `getZoneId()` so a future venue manifest with
non-numeric section ids still resolves.

**Builder's call:** `Listing` does not gain a `zone` field. The predicate resolves
`getZoneId(listing.sectionId)`, which is a pure function of data the listing
already carries. Adding a denormalized field would create a second place for zone
to be wrong.

### 2. Generating all six perks

In `createManifestSeatMapModel.ts`, beside the existing three:

- `ada_accessible` — listings in the last row of a section, in a fixed subset of
  sections (deterministic, seeded, roughly one section in eight). ADA seating in a
  real venue is located, not scattered.
- `super_seller` — a seeded ~20% of listings. It is a seller trait, so it must not
  correlate with location.
- `vip` — ~15% of `club-reserved` listings, plus a sparse ~2% elsewhere. VIP tracks
  premium inventory without making "VIP + Lower Box" impossible by construction.

All of it goes through the existing `rng` so the map stays deterministic across
reloads. **The draw order must not be disturbed.** `createListing` draws
`food_and_drink` at line 482 and then `dealScore` at line 488 from the same `rng`;
new perk draws must come after *every* existing draw in the function, not after the
perk block, or every price and deal score in the venue shifts.

### 3. Deriving the options

A new pure module, `src/app/seatMap/behavior/filterOptions.ts`:

```ts
getAvailablePerks(listings: Listing[]): Perk[]   // in PERK_LABELS order
getAvailableZones(listings: Listing[]): Zone[]   // in table order, never 'unknown'
```

Both are computed from `model.listings` — the **unfiltered** set — so the menus
don't shrink as the buyer narrows. A perk or zone with zero listings in the venue
never appears; one that merely has zero listings *right now* stays visible and
selectable, as production does.

### 4. Filter state and the predicate

`useSeatMapPrototypeViewState` gains two pieces of state beside `quantityFilter`:

```ts
const [perkFilter, setPerkFilter] = useState<Set<Perk>>(() => new Set());
const [zoneFilter, setZoneFilter] = useState<Set<ZoneId>>(() => new Set());
```

and `matchesFilters` grows two clauses:

```ts
listing.quantityAvailable >= quantityFilter
  && (perkFilter.size === 0 || [...perkFilter].every((p) => listing.perks.includes(p)))
  && (zoneFilter.size === 0 || zoneFilter.has(getZoneId(listing.sectionId)))
  && decisionPredicates.every((p) => p(listing))
```

**Builder's call — perks are AND, zones are OR.** Two perks means "has both":
checking Aisle and Food & Drink asks for a listing that is both, which is what a
feature checklist means. Two zones means "in either": zones are mutually
exclusive, so AND would always return nothing. The empty set means no constraint
in both cases.

Everything downstream is already correct by construction: `listings`,
`listingsBySection`, `visualSeatAssignments`, `pinsBySection` and the
selected-listing-cleared effect all read from `matchesFilters`, and
`useFeatureState` paints a section unavailable when its listing list empties.
`resetViewState` clears both sets.

### 5. `FilterDropdown` (desktop)

New: `src/app/components/chrome/FilterDropdown.tsx`. A presentational shell —
anchored panel, white, 8px radius, shadow, `max-h` with internal scroll, the
caller supplies the content.

- Anchored under its trigger chip, left-aligned, 4px gap, flipped above when there
  isn't room below.
- Closes on outside pointerdown, on Escape, and on a second click of its trigger.
- Focus moves into the panel on open and returns to the trigger on close.
  `role="dialog"`, `aria-modal="false"`, labelled by its heading. The trigger
  carries `aria-expanded` and `aria-haspopup="dialog"`.
- Selections apply immediately — no Apply button. The buyer sees the map narrow
  while the menu is open, which is the whole point of the map being the hero.
- `z-index` above the filter row and the map, below the ticket detail page and the
  mobile sheets. Rendered at the app root rather than inside the filter row, so the
  panel escapes the map container's overflow clipping — the same reason
  `FilterSheet` is rendered there.

### 6. Menu content

Two content components, both shared between the desktop dropdown and the mobile
sheet so there is one definition of each row:

**`PerkFilterList`** — production's checkbox row: 20px box (pink `#CE3197` when
checked), lucide icon, bold label, Small/Regular description beneath, aligned to
the label. `CheckboxRow` already exists in `FilterSheet.tsx` and moves out to be
shared. `PERK_ICONS` and `PERK_DESCRIPTIONS` currently live in
`ticketDetail/TicketDetailPerks.tsx` and move to a shared module beside
`PERK_LABELS` so the menu and the detail page can't drift apart. The sheet's
`PERK_FILTERS` array of hardcoded descriptions is deleted.

**`ZoneFilterList`** — production's zone pill: a full-width row, 1px `line`
border, 4px radius, a 20px color dot from the zone table, then the label. Selected
is the teal the sheet's pills already use — `#DAFAFB` fill on a `#086E88` border
and label. `role="checkbox"` with `aria-checked`, since these are multi-select.

### 7. Chip labels and the filter row

`StaticChip` is replaced for these two chips by a real trigger that reports its
state, following production:

- none selected → "Perks" / "Zones"
- one selected → that option's label ("Aisle", "Club Reserved")
- more than one → "Perks (2)" / "Zones (3)"

**Builder's call:** if a single selection's label doesn't fit the chip, fall back to
the count form rather than truncating. "Upper Out/Infield" and "Front of Section"
won't fit a `flex-1` chip in a 40%-wide sidebar, and the row already switches to
`grow` when the compare chip or "Find my seats" is present precisely because labels
were truncating.

An active chip takes the same teal treatment as the selected pills, so the row
shows at a glance that something is narrowing the map.

The Zones chip currently renders on mobile and desktop; Perks is desktop-only
(`{!isMobile && <StaticChip label="Perks" …>}`). **Builder's call:** keep that
split. Mobile reaches perks through All Filters, as the Figma shows, and the
mobile row is already horizontally scrolling.

### 8. Mobile

- **Zones** chip opens a dedicated `ZoneSheet` — centered "Zones" title, X close,
  `ZoneFilterList`, and the Reset / View Results CTA bar. It reuses `FilterSheet`'s
  4-phase enter/exit machine and its backdrop and sheet animations, so every mobile
  surface moves identically. The sheet chrome is close enough to `FilterSheet`'s
  that the header, backdrop and CTA bar are extracted into a small
  `FilterSheetShell` rather than copied.
- **All Filters** gains a Zones section (`ZoneFilterList`) and its existing Premium
  Perks section becomes live (`PerkFilterList`).
- Both CTA bars read **"View N Results"**, N being the current filtered listing
  count — the Figma shows a live count, and the current sheet's bare "View Results"
  loses the one piece of feedback that tells a buyer whether their filters went too
  far.
- `Reset` clears perks, zones, quantity and sort.

### 9. Model B

Decided with the user: **a Best Match answer is itself a set of filters**, so the
two surfaces must not both claim to own the narrowing.

- Touching a perk or zone control while a decision question is active **dismisses
  and resets the question**. The decision panel returns to its unanswered state,
  `rankIndex` ordering falls away, and the sort control unlocks and returns to its
  previous value. The buyer's perk and zone selections survive untouched — they
  are what the buyer just asked for.
- With no question active, perks and zones behave as ordinary filters and sort
  works normally.
- This replaces predicate composition between the two as the user-visible rule.
  `decisionPredicates` stays in `matchesFilters` — it is still the mechanism — but
  in practice the two sets are never both non-empty.

`useDecisionTree` gains a `reset()` the filter controls call. **Builder's call:** the
reset fires on a *change* to perks or zones, not on merely opening a menu, so a
buyer can look without losing their answer.

#### The premium-perks question

`tree.ts:131` ranks by `perkCount(l) * 10 + l.dealScore` and filters on
`l.perks.length > 0`. With `super_seller` on ~20% of all listings, that ranking
would be led by a seller trait that says nothing about where you sit.

In scope: `perkCount` becomes a count of **location** perks only —
`front_of_section`, `aisle`, `vip`, `food_and_drink` — and the question's `filter`
tests for at least one of those. `super_seller` and `ada_accessible` stop
participating in the premium-perks question entirely; they remain fully
filterable from the filter row, which is where a buyer who wants them will look.
`ranking.test.ts` and the `premium-perks` cases in `tree.ts` update accordingly.

### 10. Empty results and clearing

Two filters that compose can empty the list, which the quantity picker alone could
never do. Both of the following are my calls, not the user's — flagged here so
they can be checked while reading.

- **Desktop clear.** Each dropdown gets a `Clear` text button in its header,
  shown only when that filter has a selection. Without it the only way back to
  unfiltered on desktop is reopening each menu and unchecking each row — the
  prototype panel's Reset also wipes selection, config and comparison, so it isn't
  a filter control.
- **Empty state.** When the filtered list is empty, `ListingsPanel` shows a short
  message with a "Clear filters" action that resets perks, zones and quantity.
  Today it renders bare gray text; with filters that can genuinely empty the list,
  a buyer needs a way out that doesn't require guessing which filter did it.

**Structurally impossible combinations.** Perks AND means some pairs return
nothing — VIP + ADA, for instance. That is acceptable and is what the empty state
is for. What is not acceptable is a *single* option that can never return
anything, so the generator must guarantee every perk and every zone has listings
behind it, and `vip` must not be confined so tightly that VIP + a non-Club-Reserved
zone is impossible by construction: VIP concentrates in `club-reserved` but appears
sparsely elsewhere. No per-option result counts and no disabled rows — production
shows neither, and counts would need a filtered pass per option on every keystroke.

### 11. Tests

Vitest, alongside the existing `ranking.test.ts` / `rules.test.ts` pattern. The
pure layers are where the value is:

- `zones.test.ts` — section id → zone id across each range, the non-numeric
  patterns, and the three structural sections landing in `unknown`.
- `filterOptions.test.ts` — options derived from listings; a perk present on no
  listing is absent; `unknown` never appears among zones.
- `matchesFilters` — perks AND, zones OR, empty set is no constraint, composition
  with quantity and with Model B's decision predicates.
- A generator test asserting all six perks now appear somewhere in the venue, that
  every zone has listings behind it, and that `vip` appears in at least one
  non-`club-reserved` section.
- `ranking.test.ts` — the premium-perks question ignores `super_seller` and
  `ada_accessible`.
- A test that changing perks or zones resets an active decision answer and leaves
  the perk/zone selections in place.

Interaction tests for the dropdown are not proposed; visual verification in the
browser covers it, per the repo's practice.

## What's left to the builder

- Dropdown anchoring: plain `getBoundingClientRect` plus a fixed-position panel,
  or a small hook. No positioning library is in `package.json` and none should be
  added for this.
- Whether `ZoneSheet` and `FilterSheet` share one component with a mode prop or two
  components over a shared shell. The shell extraction is the requirement; the
  split is the builder's.
- Exact dot size, row height and gaps, from the Figma components
  (`FNLdrhpwkTmLlnkqnx8p9G`, `<zone filters>` `3653:29068`; perks dropdown
  `5085:36221`; mobile zone sheet `5085:36339`).
- The specific sections chosen for ADA inventory, and the exact perk rates, as
  long as they're seeded and every perk appears somewhere.

## Files touched

```
src/app/seatMap/model/zones.ts                        new
src/app/seatMap/model/zones.test.ts                   new
src/app/seatMap/model/perkMeta.ts                     new (labels, icons, descriptions)
src/app/seatMap/behavior/filterOptions.ts             new
src/app/seatMap/behavior/filterOptions.test.ts        new
src/app/components/chrome/FilterDropdown.tsx           new
src/app/components/chrome/PerkFilterList.tsx           new
src/app/components/chrome/ZoneFilterList.tsx           new
src/app/components/chrome/ZoneSheet.tsx                new
src/app/components/chrome/FilterSheetShell.tsx         new

src/app/seatMap/state/useSeatMapPrototypeViewState.ts  filter state + predicate
src/app/seatMap/components/SeatMapRoot.tsx             wiring, sheet hosting
src/app/components/chrome/FilterChips.tsx              real triggers, labels
src/app/components/chrome/FilterSheet.tsx              live perks, Zones section, count
src/app/seatMap/mock/createManifestSeatMapModel.ts     all six perks, ZoneId
src/app/seatMap/config/themes.ts                       getZoneColor reads the table
src/app/components/ticketDetail/TicketDetailPerks.tsx  import from perkMeta
src/app/seatMap/behavior/utils.ts                      PERK_LABELS moves out
src/app/components/ListingsPanel.tsx                   empty state + clear filters
src/app/seatMap/decisionTree/tree.ts                   location-only perkCount
src/app/seatMap/decisionTree/useDecisionTree.ts        reset() for filter changes
src/app/seatMap/decisionTree/ranking.test.ts           premium-perks cases

CLAUDE.md, INTERACTION.md, PROJECT.md                  document the filters
```

## Size

A project. The data layer and the predicate are small and well-isolated; the new
dropdown, the two list components, the mobile sheet and the chip triggers are the
bulk of it.
