# React 19 Migration Plan

Scope: this prototype repo only. Not a rehearsal for the production VividSeats app.

## Why now

[UI SDK](./UI_SDK_ADOPTION.md) declares `react: >=19` as a hard peer dependency. React 19
is a prerequisite for that work, and it is cheap to do here — see the audit below.

## Audit: what this repo actually uses

I swept `src/` for every API React 19 changed or removed. Findings:

| Risk | Status in this repo |
| --- | --- |
| `ReactDOM.render` / `hydrate` (removed in 19) | Not used. `src/main.tsx:7` already uses `createRoot`. |
| `ReactDOM.findDOMNode` (removed) | Not used. |
| `propTypes` / `defaultProps` on function components (removed) | Not used. |
| String refs (removed) | Not used. |
| Legacy Context (`contextTypes`) (removed) | Not used. |
| `forwardRef` (now optional; `ref` is a plain prop) | Not used anywhere. No codemod needed. |
| `<Context.Provider>` → `<Context>` (old form still works) | No `createContext` in `src/`. |
| `react-test-renderer` (deprecated) | Not used. No `@testing-library/*` either. |
| `react-dom/server` APIs | Used in `src/app/components/listingCopy.test.tsx` via `renderToStaticMarkup`. Still supported in 19; no change required. |
| Ref callback cleanup return values (19 now errors on implicit returns) | No ref callbacks in `src/`. |
| Detached `createRoot` lifecycles | `src/app/seatMap/maplibre/useMapPins.ts` creates one root per marker (lines 221, 564). **Already defensively written** — every `root.unmount()` is deferred via `setTimeout(…, 0)` with a comment explaining why (lines 185, 516, 530, 894). This is the one area to verify by hand, not by grep. |

**Conclusion: there are no known code incompatibilities.** The surface area is 38 `.tsx`
files, ~5,400 lines, with no class components and no legacy API usage.

## Dependency compatibility

Verified against the installed `peerDependencies`, not from memory:

| Package | Installed | Declared React range | React 19 OK |
| --- | --- | --- | --- |
| `lucide-react` | 0.487.0 | `^16.5.1 \|\| ^17 \|\| ^18 \|\| ^19` | Yes |
| `@tanstack/react-virtual` | 3.13.23 | `^16.8 \|\| ^17 \|\| ^18 \|\| ^19` | Yes |
| `agentation` | 3.0.2 | `>=18.0.0` | Yes |
| `@vitejs/plugin-react` | 4.7.0 | peers on `vite` only | Yes |
| `maplibre-gl`, `pbf`, `tiny-sdf`, `opentype.js`, `canvas`, `wawoff2` | — | framework-agnostic | N/A |

No dependency blocks the upgrade.

## The pre-existing type/runtime mismatch

`package.json` currently pins:

```
react        18.3.1
react-dom    18.3.1
@types/react      ^19.2.14   ← resolved to 19.2.14
@types/react-dom  ^19.2.3
```

**The types are already a major version ahead of the runtime.** This is latent: the
editor and `tsc` have been type-checking against React 19 semantics against an 18.3.1
runtime for some time. Upgrading the runtime *closes* a correctness gap rather than
opening one. It also means the migration will produce close to zero new type errors,
because the codebase has effectively been written against 19's types already.

## Plan

### Step 0 — Establish a baseline

Before touching anything, capture a known-good reference so the diff is attributable:

1. `npm run build` — record that it passes and note the bundle size.
2. `npm run test` — record the pass count.
3. `npx tsc --noEmit` — record the current error count (this is *not* currently wired
   into any npm script, so the number is unknown going in; it may be non-zero today).
4. Capture reference screenshots of the three routes (main map, `/zones`, ticket detail)
   on desktop and mobile widths. See the headless-Chrome/WebGL constraint — the app
   blanks in headless Chrome without a SwiftShader flag.

Commit nothing. This is measurement only.

### Step 1 — Bump the runtime

```bash
npm install react@19 react-dom@19
```

Resolves to 19.3.1. Pin exactly (`"react": "19.3.1"`) to match the existing convention
in this `package.json`, where `react`, `lucide-react`, `tailwindcss`, `vite`, and
`vitest` are all exact-pinned while utility libs float.

Leave `@types/react` and `@types/react-dom` alone — they are already correct.

### Step 2 — Typecheck and build

```bash
npx tsc --noEmit
npm run build
npm run test
```

Expectation: clean, for the reasons above. If `tsc` surfaces anything, it will almost
certainly be in one of two buckets:

- **`JSX.Element` → `React.JSX.Element`.** The global `JSX` namespace is gone in 19's
  types. Grep found no usage, but this is the usual first casualty.
- **`useRef()` with no argument.** React 19 requires an explicit initial value.
  `useRef<T>(null)` is the fix.

### Step 3 — Exercise the per-marker roots

This is the only step that needs a human at the keyboard. The pin markers in
`useMapPins.ts` are React roots mounted *outside* the main tree and torn down on map
events, which is exactly the pattern React 19's stricter root lifecycle rules target.

Run `npm run dev` and, with the console open, confirm no warnings or errors while:

- Panning and zooming so pins enter and leave the viewport (exercises create/unmount churn).
- Selecting a pin, then selecting another (exercises line 185's replace path).
- Switching venues from `PrototypeControls` (exercises the bulk teardown at line 894).
- Navigating between `/` and `/zones` (exercises unmount-during-parent-unmount).
- Toggling React StrictMode on in `src/main.tsx` temporarily — 19 double-invokes more
  than 18 did, and these detached roots are the likeliest thing to show a seam.

If a "synchronously unmount during render" or "container already passed to createRoot"
warning appears, the `setTimeout(…, 0)` defers should become `queueMicrotask` or, better,
a single teardown queue flushed once per frame. Do not paper over it with a longer timeout.

### Step 4 — Visual verification

Re-capture the Step 0 screenshots and diff. Pay attention to:

- **Pin enter/exit animations.** `Pin.tsx` drives its own CSS animations keyed off a
  `useTransition` *prop* (not the hook — the name collision is cosmetic). Changed React
  batching could alter when those classes land.
- **The four-phase sheet/panel state machines** in `FilterSheet.tsx` and
  `ComparisonView.tsx` (`closed → entering → open → exiting`). These sequence transitions
  through `useState` + `useEffect` and are the most batching-sensitive code in the repo.
  Open and close both, on desktop and mobile, and watch for a dropped or doubled frame.
- Row/seat detail rendering at high zoom.

### Step 5 — Optional cleanups unlocked by 19

Do these only if Steps 2–4 are clean, and as a **separate commit** so the upgrade stays
bisectable:

- Add a `typecheck` script (`tsc --noEmit`) to `package.json`. `CLAUDE.md` notes there is
  no lint script; a typecheck script is the cheapest guard available and the repo has no
  automated gate today.
- Nothing else. Resist adopting `use()`, Actions, or the compiler in the same change.

## What this plan deliberately does not do

- **No React Compiler.** Separate decision, separate risk, and this codebase's heavy
  `memo` usage in `Pin.tsx` deserves measurement before it is handed to a compiler.
- **No Suspense/`use()` refactors.** The mock data layer is synchronous; there is nothing
  to gain.
- **No `@types` bump.** Already done, accidentally.

## Rollback

Single-commit revert of `package.json` + `package-lock.json`. No source changes are
expected, so there is nothing else to unwind.

## Effort

Steps 1–2 are minutes. Step 3 is the real work and is manual-verification-bound.
Step 4 is a screenshot pass. The honest risk here is not the upgrade — it is the
`useMapPins` detached-root pattern, which was already fragile before React 19 and
which this upgrade gives us a reason to look at closely.

---

# Execution Record — completed 2026-12-02

Executed against `origin/main` at `2cea382` ("Add model B's decision tree and make the
filter row real", #42), merged in before starting.

**Outcome: done. `react` and `react-dom` 18.3.1 → 19.3.1, zero source changes required.**

The entire diff is two lines of `package.json` plus the lockfile.

## Verification

| Check | Baseline (18.3.1) | After (19.3.1) |
| --- | --- | --- |
| `npm run typecheck` | 0 errors | **0 errors** |
| `npm run test` | 236 passed / 22 files | **236 passed / 22 files** |
| `npm run build` | passes | **passes** |
| Main chunk | 1,541.02 kB (438.59 kB gzip) | **1,618.10 kB (461.07 kB gzip)** |
| CSS | 109.79 kB (18.26 kB gzip) | 109.79 kB (unchanged) |
| Console errors/warnings during pin churn | — | **none** |
| Console under `StrictMode` | — | **none** |

Bundle cost of the upgrade: **+77 kB raw, +22.5 kB gzip.** That is React 19 itself, not
anything in `src/`.

## Corrections to the plan as written

Two things the plan got wrong, both worth recording:

1. **The baseline build was already broken** — not by anything React-related. `#42`
   introduced `motion` (`^14.14.0`) as an import in four files; it was in `package.json`
   and the lockfile but not installed in this worktree, so `npm run build` failed on
   `Rollup failed to resolve import "motion/react"`. A plain `npm install` fixed it.
   `motion@14.14.0` declares `react: ^18.0.0 || ^19.0.0`, so it was never a blocker — but
   the plan's Step 0 should have begun with `npm install`, not with `npm run build`.

2. **The repo already had a `typecheck` script.** Step 5 proposed adding one; `#42` had
   already landed it. No change made.

The audit itself held up. Re-run after merging `#42` (which added 20+ files including
`FilterDropdown.tsx`, `DecisionSheet.tsx`, `ScrollRow.tsx`), the only new finding was
`createContext` in `FilterDropdown.tsx:30` — and `<Context.Provider>` still works in 19,
so no change was needed. Still zero `forwardRef`, `defaultProps`, `propTypes`, string
refs, `findDOMNode`, `JSX.Element`, or bare `useRef()`.

## Step 3 — the detached pin roots

This was flagged as the one real risk. It is clean.

Driven via CDP in headless Chrome against the production bundle, with
`Runtime.consoleAPICalled` and `Runtime.exceptionThrown` captured throughout: cold load
of `/` (27 pin markers), six wheel-zoom cycles to churn marker create/unmount, two
successive pin clicks (the replace path at `useMapPins.ts:185`), navigation to
`/model-b`, `/zones`, back to `/`, then mobile at 375×812.

**Zero errors, zero warnings.** Repeated with `StrictMode` wrapped around `<App />` and
rebuilt: also zero. The existing deferred-`unmount()` pattern needs no change.

`StrictMode` was a temporary diagnostic and has been reverted; `src/main.tsx` is
unmodified.

## Step 4 — visual verification, and a false positive worth documenting

Screenshots were captured on both versions across 7 view/route combinations and diffed
pixel-wise. **Final answer: no visual regression.** But the first measurement said
otherwise, and the way it failed is a trap for anyone repeating this:

- First pass reported **5.133% differing pixels** on `/` desktop (and 3.269% on the
  pin-selected view), confined entirely to the map region (`x >= 1219`); the React-rendered
  panel and header were pixel-identical.
- A control of React 19 against itself came back **0.000%**, which appeared to confirm
  the rendering was deterministic and the diff therefore real.
- Offset search showed the whole map region was translated exactly **2 device px
  (= 1 CSS px at DPR 2)** vertically: diff fell from 11.4% to 0.015% at `dy = -2`.
- But the underlying state was identical in both versions: `getBoundingClientRect` on the
  canvas and every ancestor matched to 3 decimals (`top: 121.125`), the MapLibre camera
  matched to 10 decimals (`center`, `zoom: 12.4558867856`, `bearing: -57`), all 27 marker
  `style.transform` strings were byte-identical, and a *clipped* capture of the canvas
  alone diffed at **0.000%**.
- Falsification: running the **same React 18 build twice** produced a 5.133% diff between
  those two runs, and React 18 run B matched React 19 at **0.000%**.

So the 1px shift is a flaky headless-compositing artifact affecting full-page captures of
a WebGL layer sitting at a fractional offset (`top: 121.125px`, from the flex layout). It
is uncorrelated with the React version. The initial control was simply too weak — two
warm-cache runs happened to round the same way.

**Lesson for the next visual diff in this repo: a same-version control must be run at
least twice in independent browser sessions before any cross-version diff is trusted, and
a clipped per-element capture is more reliable than a full-page one for the map.**

## Not done

Per the plan's own exclusions: no React Compiler, no `use()`/Suspense refactors, no
`@types` change (already on 19.2.14). Nothing committed — the working tree holds the
change for review.

## Next

[UI_SDK_ADOPTION.md](./UI_SDK_ADOPTION.md) Phase 0 is now satisfied. `@ui-sdk/react`'s
`react: >=19` peer dependency is met.
