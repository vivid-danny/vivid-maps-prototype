# Model C Save Snackbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Raise model B's save snackbar for model C's three save paths, as a page-level pill 24px from the top of the viewport.

**Architecture:** `useSaveSnackbar` and `SaveSnackbar` are already model-agnostic and are reused unchanged except for one new entrance-direction prop. The model rule moves into `behavior/comparison.ts` beside `showsCompareChip`, which is where this codebase keeps per-model rules and the only place it can be unit-tested — `SeatMapRoot` has no test file. `SeatMapRoot` routes all three of C's save controls through one toggle helper.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Vitest, `motion`.

**Spec:** `docs/superpowers/specs/2026-12-10-model-c-save-snackbar-design.md`

## Global Constraints

- Models A and `off` raise no snackbar. Model B's copy, action, timing and position are unchanged.
- Position: `top-6` for C (24px, matching `RAIL_BOTTOM_GAP` in `src/app/seatMap/modelC/sheetTop.ts`), on both desktop and mobile. B keeps `bottom-24` on mobile and `bottom-6` on desktop.
- The toast is suppressed while the comparison surface is open (`z-[80]` covers the toast's `z-[70]`).
- Un-saving raises nothing. A save blocked by `MAX_COMPARISON` (5) raises nothing.
- Tailwind only emits classes it can see in source: write `top-6`, `bottom-6`, `bottom-24` out in full, never build them by interpolation.

## Review Focus

1. Saving from `ExpandingCard` while the expanded card's scrim is up — the toast must render above the `z-[39]` scrim, not under it. Covered by the `z-[70]` container, asserted in Task 2.
2. A save that hits `MAX_COMPARISON` — the bookmark is disabled at capacity, but the helper must still guard, since `toggleComparison` silently no-ops. Asserted in Task 1 via `isComparisonFull` in the helper's own guard and in Task 3's manual check.
3. Un-saving a listing (bookmark pressed twice) — must raise nothing, and must not re-raise the previous message. Asserted in Task 1.
4. `prefers-reduced-motion` with a top pill — the existing media query zeroes `.save-snackbar`'s animation; the new `--top` modifier must be covered by it too or the pill slides in for a user who asked it not to. Asserted in Task 2.
5. Model A with model C's code path live — `showsSaveSnackbar('a')` must be false, so A's silence is preserved and the A/C comparison stays honest. Asserted in Task 1.

---

### Task 1: The per-model rule

**Files:**
- Modify: `src/app/seatMap/behavior/comparison.ts`
- Test: `src/app/seatMap/behavior/comparison.test.ts`

**Interfaces:**
- Produces: `showsSaveSnackbar(model: ComparisonModel): boolean`

- [ ] **Step 1: Write the failing tests** in `comparison.test.ts`, in a `describe('showsSaveSnackbar')` block:

```ts
it('raises a save toast for models B and C', () => {
  expect(showsSaveSnackbar('b')).toBe(true);
  expect(showsSaveSnackbar('c')).toBe(true);
});

it('stays silent for model A and off', () => {
  expect(showsSaveSnackbar('a')).toBe(false);
  expect(showsSaveSnackbar('off')).toBe(false);
});
```

- [ ] **Step 2: Run them and verify they fail**

Run: `npx vitest run src/app/seatMap/behavior/comparison.test.ts`
Expected: FAIL — `showsSaveSnackbar is not a function`.

- [ ] **Step 3: Implement `showsSaveSnackbar(model: ComparisonModel): boolean`** in `src/app/seatMap/behavior/comparison.ts`, beside `showsCompareChip`, with a doc comment in that file's voice explaining why A stays silent (its tray flow already animates the listing into a visible tray, so a toast would double the confirmation) and why `off` has nothing to confirm.

- [ ] **Step 4: Run them and verify they pass**

Run: `npx vitest run src/app/seatMap/behavior/comparison.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/seatMap/behavior/comparison.ts src/app/seatMap/behavior/comparison.test.ts
git commit -m "Add showsSaveSnackbar: which models confirm a save"
```

---

### Task 2: A top-entering pill

**Files:**
- Modify: `src/app/seatMap/modelB/SaveSnackbar.tsx`
- Modify: `src/styles/index.css:207-234`
- Test: `src/app/seatMap/modelB/SaveSnackbar.test.tsx` (create)

**Interfaces:**
- Consumes: `SnackbarState` from `./useSaveSnackbar`.
- Produces: `SaveSnackbarProps` gains `enterFrom?: 'bottom' | 'top'`, default `'bottom'`.

- [ ] **Step 1: Write the failing tests** in `SaveSnackbar.test.tsx`. Render with a fixed `snackbar` object (`{ message: 'Saved!', actionLabel: 'Compare', key: 1 }`) and assert on `screen.getByRole('status')`:

```tsx
it('rises from below by default, matching model B', () => {
  // the pill is the status node's only element child
  expect(pill().className).toContain('save-snackbar');
  expect(pill().className).not.toContain('save-snackbar--top');
});

it('descends from above when entering at the top', () => {
  // enterFrom="top"
  expect(pill().className).toContain('save-snackbar--top');
});

it('sits above the expanded-card scrim and the full-screen detail', () => {
  expect(screen.getByRole('status').className).toContain('z-[70]');
});

it('takes its position from the caller', () => {
  // className="top-6"
  expect(screen.getByRole('status').className).toContain('top-6');
});
```

- [ ] **Step 2: Run them and verify they fail**

Run: `npx vitest run src/app/seatMap/modelB/SaveSnackbar.test.tsx`
Expected: FAIL — `save-snackbar--top` absent.

- [ ] **Step 3: Add `enterFrom?: 'bottom' | 'top'` to `SaveSnackbarProps`** and append `save-snackbar--top` to the pill's class list when it is `'top'`. Document in the prop's comment that position and entrance are separate because the caller owns position: a pill placed at the top that rises from below reads as leaving, not arriving.

- [ ] **Step 4: Add the CSS** in `src/styles/index.css`, next to `@keyframes saveSnackbarIn`: a `saveSnackbarInFromTop` keyframe entering from `translateY(-8px)`, a `.save-snackbar--top` rule using it at the same `200ms ease-out both`, and `.save-snackbar--top` added to the `prefers-reduced-motion` block that sets `animation: none`.

- [ ] **Step 5: Run the tests and verify they pass**

Run: `npx vitest run src/app/seatMap/modelB/SaveSnackbar.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/seatMap/modelB/SaveSnackbar.tsx src/app/seatMap/modelB/SaveSnackbar.test.tsx src/styles/index.css
git commit -m "Let the save snackbar enter from the top"
```

---

### Task 3: Wire model C's three save paths

**Files:**
- Modify: `src/app/seatMap/components/SeatMapRoot.tsx` (the `handleToggleCompareFromDetail` definition around line 490; the `CardRail` and `ExpandingCard` props around lines 927 and 939; the `SaveSnackbar` mount around line 1121)

**Interfaces:**
- Consumes: `showsSaveSnackbar` (Task 1); `SaveSnackbar`'s `enterFrom` (Task 2).
- Produces: `toggleCompareWithFeedback(listingId: string): void` — local to `SeatMapRoot`.

- [ ] **Step 1: Add `toggleCompareWithFeedback(listingId: string): void`**, a `useCallback` that calls `notifySaved(comparedCount + 1)` when `showsSaveSnackbar(comparisonModel) && !isCompared(listingId) && !isComparisonFull`, then `handleToggleCompare(listingId)`. Comment it as the single save path for every control that can add a listing, so the three C controls cannot drift apart.

- [ ] **Step 2: Reduce `handleToggleCompareFromDetail` to a guarded call** to `toggleCompareWithFeedback(detailListingId)` — its `isModelB` condition and its own `notifySaved` call go away, since the helper now holds the rule for every model.

- [ ] **Step 3: Point `CardRail`'s and `ExpandingCard`'s `onToggleCompare` at the helper.** `CardRail` takes `(listingId: string) => void`, so pass `toggleCompareWithFeedback` directly; `ExpandingCard` takes `() => void`, so keep the existing arrow and swap the callee.

- [ ] **Step 4: Widen the mount condition** from `isModelB` to `showsSaveSnackbar(comparisonModel)`, and give `SaveSnackbar` model C's position and entrance: `className={isModelC ? 'top-6' : isMobile ? 'bottom-24' : 'bottom-6'}` and `enterFrom={isModelC ? 'top' : 'bottom'}`. Update the comment above the mount so it names C as well as B.

- [ ] **Step 5: Verify the suite and the types**

Run: `npm run typecheck && npm run test`
Expected: PASS, with no change to model B's existing snackbar tests.

- [ ] **Step 6: Verify in the browser** at `/model-c`, mobile viewport. Save from the rail card's bookmark at the `cards` detent, from `ExpandingCard`'s bookmark with the scrim up, and from the full-screen detail's chip. Each raises the pill 24px below the top edge, over the event header, un-dimmed by the scrim. Un-save raises nothing. Confirm desktop `/model-c` saves from the detail chip, and that `/model-a` still raises nothing.

- [ ] **Step 7: Commit**

```bash
git add src/app/seatMap/components/SeatMapRoot.tsx
git commit -m "Confirm a model C save with a top snackbar"
```

---

### Task 4: Document the behaviour

**Files:**
- Modify: `CLAUDE.md` (the Model C bullet list), `INTERACTION.md`

- [ ] **Step 1: Add a Model C bullet to `CLAUDE.md`** recording that a save raises B's `SaveSnackbar` at `top-6`, why it is page-level rather than inside the map/drawer region (the expanded card's `z-[39]` scrim), and that `showsSaveSnackbar` holds the model rule.
- [ ] **Step 2: Record the same in `INTERACTION.md`** in that file's format, if it documents comparison feedback; skip with a note in the commit message if it does not.
- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md INTERACTION.md
git commit -m "Document model C's save confirmation"
```
