# UI SDK Adoption Plan

Targeted pilot. Replace hand-rolled overlays and form controls only. The map, pins,
listing rows, and all venue geometry are explicitly out of scope.

## What UI SDK is

[`vercel-labs/ui`](https://github.com/vercel-labs/ui) — published as `@ui-sdk/react` +
`@ui-sdk/core`, Apache-2.0. It is a library of *behaviors*, not styles: keyboard
navigation, focus management, selection, dismissal, popup positioning, and ARIA wiring,
with the visual layer left entirely to you.

That shape is the reason it is worth considering here. This prototype's whole value is
its bespoke visual language — Vivid pink, GT Walsheim, the four-phase sheet
choreography. A styled library (MUI, Chakra) would fight that. An unstyled behavior
library replaces only the part we are getting wrong.

### Hard constraints

| Constraint | Detail |
| --- | --- |
| React | `>=19` peer dependency — **blocked on [REACT_19_MIGRATION.md](./REACT_19_MIGRATION.md)** |
| `@types/react` | `>=19.2.10` — already satisfied (19.2.14 installed) |
| Version | `0.1.0-beta.23` — early beta, Vercel beta terms, APIs may change before GA |
| Import style | Per-component entries only: `import { Select } from "@ui-sdk/react/select"`. There is no root barrel import. |
| Tailwind | Optional. Components ship unstyled; an optional `@ui-sdk/core/web.css` baseline can be imported into `layer(components)` after Tailwind. **We should not import it** — we have a complete design system already. |

`0.1.0-beta.23` is the single most important fact in this document. It is why this is a
pilot and not a migration, and why the exit criteria below matter more than the
adoption steps.

## The problem being solved

Three concrete pathologies in the current code, found by audit:

### 1. The invisible-native-`<select>` hack, repeated

There are 10 `<select>` elements across the two prototypes. At least four of them use the
same workaround: render a styled `<span>` + chevron, then lay a fully transparent native
`<select>` over the top at `absolute inset-0 opacity-0`.

```tsx
// src/app/components/chrome/FilterChips.tsx:108
<select
  aria-label="Ticket quantity"
  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
>
```

Same pattern at `ListingsPanel.tsx:137`, `ZoneListingsPanel.tsx:78`, and three times in
`ZoneFilters.tsx`. Even the comments acknowledge it — *"the native `<select>` is laid
transparently over it."*

The cost: the open dropdown is OS chrome that cannot be styled, so it breaks the premium
visual language at exactly the moment the user interacts; the focus ring has to be
reconstructed with `has-[:focus-visible]:ring-1`; and the selected-value text is
duplicated between the visible `<span>` and the `<option>` list, which is a real
desync bug waiting to happen.

### 2. Overlays with no focus management

`FilterSheet.tsx` and `ComparisonView.tsx` are both modal surfaces. Across the entire
`src/` tree:

- `createPortal` usage: **0** — both overlays render in place, relying on `z-[70]` /
  `z-[80]` to escape stacking contexts
- `role="dialog"` / `aria-modal`: **1 each**, both in `FilterSheet` — `ComparisonView`
  has neither
- Focus trap, focus restore on close, or `autoFocus`: **none anywhere**

So opening the compare tray leaves keyboard focus behind it, tabbing walks into the
listings underneath, and closing drops focus to `<body>`. Escape-to-close is
hand-implemented separately in each file.

### 3. Duplicated phase state machines

`FilterSheet.tsx` and `ComparisonView.tsx` each hand-roll an identical
`closed → entering → open → exiting` machine with its own `useState`, two `useEffect`s,
and an Escape listener. `ComparisonView.tsx:31` says so outright: *"Mirrors the detail
panel's 4-phase enter/exit machine (SeatMapRoot)."* That is three copies.

## Scope

**In:**

| Current | UI SDK replacement |
| --- | --- |
| `FilterSheet.tsx` overlay shell | `Drawer` (mobile) / `Dialog` |
| `ComparisonView.tsx` overlay shell | `Drawer` / `Dialog` |
| The 4 overlaid-`<select>` chips | `Select` |
| `ZoneFilters.tsx` selects (3) | `Select` |
| `TicketDetailCheckout.tsx` quantity select | `Select` |
| Perk checkbox rows in `FilterSheet` | `Checkbox` + `Field` |
| Sort pill group | `Segmented Control` or `Radio` |
| `DetailPrimitives.tsx` collapsible section | `Collapsible` |

**Out — do not touch:**

- `MapLibreVenue.tsx`, `ZoneVenueMap.tsx`, `SeatMapRoot.tsx`, everything in
  `seatMap/maplibre/` — MapLibre owns this rendering, UI SDK has nothing to offer it
- `Pin.tsx` and its CSS animations
- `ListingCard.tsx`, `listingRow/*` — hand-tuned to production pixel specs, no behavior
  problem to solve
- `PrototypeControls.tsx` — dev-only surface, not worth the churn
- `useHoverIntent.ts` — per `CLAUDE.md` this defaults to `0ms`; it is load-bearing for
  map hover and must not be swapped for a library hover behavior with different timing

## Plan

### Phase 0 — Prerequisite

React 19 ships first, verified and merged. **Done — see [REACT_19_MIGRATION.md](./REACT_19_MIGRATION.md) (executed 2026-12-02, `react`/`react-dom` at 19.3.1). The `react: >=19` peer dependency is satisfied.**
carries the React upgrade; keeping them separate is what makes a bad outcome
attributable to one or the other.

### Phase 1 — Spike on one control, behind no flag

Pick the **`FilterChips` quantity select** — smallest blast radius, highest
representativeness, and it is the pattern repeated four more times.

```bash
npm install @ui-sdk/react @ui-sdk/core
```

Rebuild that one chip on `@ui-sdk/react/select`, styled with the existing
`SELECT_CHIP` Tailwind classes and the project's tokens. Do **not** import
`@ui-sdk/core/web.css`.

Answer, concretely, on the branch:

1. **Can it hit the visual spec exactly?** 32px tall, 4px radius, Small/Regular label,
   pink focus ring. If the styling hooks fight the design, stop here — that is a
   disqualifying answer and the pilot ends cheaply.
2. **Bundle cost.** Record the `npm run build` delta for one component. Per-entry imports
   should mean this is small; verify rather than assume, because `@ui-sdk/core` is a
   shared runtime that lands once and then amortizes.
3. **Does the open listbox render in a portal**, and does it escape the `z-[70]`/`z-[80]`
   stacking contexts and MapLibre's canvas? A dropdown clipped by the map is a
   non-starter.
4. **Keyboard + screen reader.** Type-ahead, arrow keys, Escape, focus restore.
5. **Mobile.** Touch target and whether it still feels native enough on a phone, where
   the OS picker was arguably an advantage.

### Phase 2 — Go/no-go

Write the answers down before continuing. Explicit exit criteria, because the dependency
is `0.1.0-beta.23`:

**Proceed if** the visual spec is reachable without fighting the library, the bundle
delta is acceptable, portaling works over the map, and keyboard behavior is strictly
better than today.

**Stop if** any of: styling requires overriding library-injected CSS; the dropdown
clips against MapLibre; the API shape forces restructuring of the filter state; or the
bundle delta is disproportionate for a prototype.

If we stop, we still keep the audit above — the focus-trap and `aria-modal` gaps in
`ComparisonView` are worth fixing by hand regardless of what happens to this dependency.

### Phase 3 — Roll out the selects

Only after a clear go. Convert the remaining selects in one pass, one commit per file:

1. `ListingsPanel.tsx` sort
2. `ZoneListingsPanel.tsx` sort
3. `ZoneFilters.tsx` (three)
4. `TicketDetailCheckout.tsx` quantity

Then delete the now-dead `opacity-0` overlay scaffolding and the duplicated
visible-label spans. **This phase should be net-negative on lines of code.** If it is
not, the abstraction is not paying for itself and that is a signal worth heeding.

### Phase 4 — Overlays

The higher-risk phase, because the four-phase enter/exit choreography is a genuine
design asset and `CLAUDE.md` is explicit that *motion orients, it doesn't entertain*.

Start with `ComparisonView.tsx` — it has *no* `role="dialog"` or `aria-modal` today, so
it has the most to gain and the least to lose.

The question to settle first: **can UI SDK's `Drawer` be driven by our existing
`compare-sheet--entering` / `--exiting` CSS classes**, or does it impose its own motion
model? If it imposes one, keep our state machine and adopt only the focus-trap and
dismissal behaviors — that is still most of the value, and it protects the motion design.

Then `FilterSheet.tsx` the same way.

Verify, on both desktop and mobile widths:

- Opening the tray moves focus into it; Tab cycles within; Escape closes; focus returns
  to the compare button that opened it
- The enter/exit animation is frame-identical to `main` — side-by-side screen recording,
  not an eyeball check
- The tray still layers correctly over MapLibre
- Per `CLAUDE.md`: there is **one** comparison flow. Listings are added from the ticket
  detail page's Compare chip; the tray reopens from the compare button in the filter row.
  Do not reintroduce a second interaction model during the refactor.

### Phase 5 — Pin the version, document the decision

```json
"@ui-sdk/react": "0.1.0-beta.23",
"@ui-sdk/core": "0.1.0-beta.23"
```

Exact pins, matching the convention already used for `react`, `lucide-react`, and
`tailwindcss`. A beta on a caret range is how a working prototype breaks on an unrelated
`npm install`.

Add a short section to `PROJECT.md` recording which primitives are UI SDK and which are
hand-rolled, so the boundary is legible to the next person — and to agents, which per
`CLAUDE.md` have mis-documented this codebase's state before.

## Risk register

| Risk | Mitigation |
| --- | --- |
| **Beta API churn before GA** | Exact version pin. Keep the blast radius to selects + two overlay shells. Every converted component has a ~50-line hand-rolled fallback in git history. |
| **Styling fights the design system** | Phase 1 gate. Never import `@ui-sdk/core/web.css`. |
| **Dropdowns clip against the MapLibre canvas** | Explicit Phase 1 check — it is a disqualifying failure, not a bug to work around. |
| **Motion regression in the sheets** | Keep our CSS phase classes if the library's motion model conflicts; adopt behavior only. |
| **Bundle growth on a prototype** | Measure in Phase 1, not after Phase 4. |
| **Scope creep into the map** | The out-of-scope list above is the contract. |

## Honest assessment

The selects are a clear win: four copies of an acknowledged hack, replaced by one
primitive, almost certainly net-negative on code, with better keyboard behavior and a
dropdown we can finally style to match the rest of the product.

The overlays are a *correctness* win (focus management is genuinely broken today) but
carry real motion risk, and the focus-trap fix could also be hand-written in an afternoon
without taking on a beta dependency.

The stated goal — "make building additional UI components easier" — is the weakest part
of the case, because it is a bet on future components that do not exist yet, priced in a
dependency at `0.1.0-beta.23`. Phase 1 is deliberately cheap so that bet can be declined
after one day's work rather than one month's.
