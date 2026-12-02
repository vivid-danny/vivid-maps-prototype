# Model B Recommendation Reasons

This note documents the per-listing reason copy in model B's decision tree: why it exists,
why nothing renders it today, and exactly how to put it back on screen.

## Why This Exists

Model B marks its top-ranked listings so a buyer can see which rows the answers actually
promoted. There have been two treatments:

1. **Reason strip** (removed). A pink-bordered strip under the card reading
   `✦ Best Match · Best value on the map — 10.0 deal score at $40.`, with the follow-up's
   own description appended as a second sentence.
2. **Badge** (current). A small pink pill over the bottom-left of the card's seat view
   reading `✦ Best Match` for rank 0 and `✦ Good Match` below it. No prose.

The strip was dropped for three reasons: the pink border competed with the card's own
edges, the appended follow-up clause restated what the active chip already said, and the
strip added a second box under every recommended row, which broke the list's rhythm.

**The reason copy itself was not the problem.** It is kept, and tested, so the writing
survives the change of treatment. See [CLAUDE.md](./CLAUDE.md) for the one-line version of
this rule.

## What Is Kept

Nothing in the render tree consumes any of this. It is live, type-checked, tested code with
no caller.

| Thing | Where | Shape |
| --- | --- | --- |
| `DecisionQuestion.reason` | `src/app/seatMap/decisionTree/types.ts` | `(listing, rank, maxRank) => string` |
| Five `reason()` generators | `src/app/seatMap/decisionTree/tree.ts` | one per question, rank-aware |
| `recommendationReason()` | `src/app/seatMap/decisionTree/ranking.ts` | pure, wraps `question.reason` |
| Three tests | `src/app/seatMap/decisionTree/ranking.test.ts` | `describe('recommendationReason')` |

The third test runs **every shipped question** through the helper at ranks 0 and 1 and
asserts a non-empty line with no `undefined` in it. That test is the whole reason this can
sit unrendered without rotting: edit a generator and break a template, and the suite fails
even though nothing on screen uses it. Do not delete it as "testing dead code" — it is the
thing keeping the code alive.

## What Was Removed

The component plumbing, and only the plumbing: a `reason` string threaded through three
components to reach a renderer that no longer exists. Spread-out dead props are what
actually rot, so they went.

- `ListingRecommendation.reason` on the card's prop type.
- `ListingsPanel`'s `getRecommendationReason` prop.
- `SeatMapRoot`'s `getRecommendationReason` callback.
- The strip markup in `ListingCard`.
- `FollowUpChip.description` — the redundant tail clause. This one is a **deliberate
  content decision, not plumbing**: the active follow-up chip is on screen next to the
  list, so the reason line should not read the answer back at the buyer. If you revive the
  reason line, do not revive this with it.

## Bringing It Back

Four edits, outside-in. The helper and the copy need no changes.

### 1. `ListingCard.tsx` — accept and render the string

```ts
export interface ListingRecommendation {
  /** 0-indexed position in the ranked set. */
  rank: number;
  reason: string;
}
```

Then render it. Decide first whether the line **replaces** the badge or joins it — showing
both says "Best Match" twice on one card. If the line replaces the badge, delete the
`{recommendation && (...)}` block over the seat view. The removed strip, for reference:

```tsx
<div className="flex flex-col">
  {row}
  <div
    onClick={() => onClick(listing)}
    className="flex cursor-pointer items-start gap-1.5 rounded-b-sm border-x border-b border-[#CE3197] bg-[#FEF9FD] px-2 py-1.5"
  >
    <Sparkles className="mt-px size-3 shrink-0 text-[#CE3197]" />
    <p className="min-w-0 text-caption leading-[18px] text-ink">
      <span className="font-bold text-[#CE3197]">
        {recommendation.rank === 0 ? 'Best Match' : 'Good Match'}
      </span>
      <span className="text-ink-muted"> &middot; </span>
      {recommendation.reason}
    </p>
  </div>
</div>
```

Note the shape this needs: the card currently `return`s the row directly, so reinstating a
strip means wrapping it again — hold the row in a `const row = (...)` and return the
wrapper. **Do not restore the pink border.** It was the stated problem. A self-contained
box under the row (`mt-1 rounded-sm bg-[#FEF9FD]`, no border) was tried and reads better.

### 2. `ListingsPanel.tsx` — thread the prop

```ts
  /** Rank-aware reason line under the badge, composed per listing. */
  getRecommendationReason?: (listing: Listing, displayedIndex: number) => string;
```

Destructure it alongside `recommendedCount`, and feed the card:

```tsx
recommendation={
  virtualRow.index < recommendedCount && getRecommendationReason
    ? { rank: virtualRow.index, reason: getRecommendationReason(listing, virtualRow.index) }
    : null
}
```

### 3. `SeatMapRoot.tsx` — compose it

Import `recommendationReason` from `../decisionTree/ranking`, then add the callback next to
`decisionRankIndex` and pass it in `decisionPanelProps`:

```ts
const getRecommendationReason = useCallback(
  (listing: Listing, displayedIndex: number) => {
    if (!decisionQuestion) return '';
    return recommendationReason(listing, displayedIndex, decisionQuestion, decision.recommendedCount);
  },
  [decisionQuestion, decision.recommendedCount],
);
```

The index passed in must be the listing's **displayed** position, not its rank in the
unfiltered set. The panel narrows further by map selection, so a reason reading "Closest to
the stage" has to be true of what the buyer is looking at right now.

> The pre-badge version of this callback took a fifth `decisionFollowUp` argument. The
> helper no longer accepts one — see `FollowUpChip.description` above. Don't add it back.

### 4. `CLAUDE.md` — correct the accuracy note

Three bullets currently say the badge is the whole treatment and the reason copy is
deliberately unrendered. If it is rendered again, those become wrong, and they are in the
file precisely so a future session doesn't delete the copy as dead code.

## Checks

```bash
npm run test        # ranking.test.ts covers the helper and every question's copy
npm run typecheck   # the card's prop type is the thing a partial re-wire breaks
```

Visual verification still matters: the reason line is variable-length prose in a fixed
80px row, so check the narrowest breakpoint (375px) and a listing with no row number.
