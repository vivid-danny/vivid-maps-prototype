import { getZone } from './zones';

/**
 * How good the view is, 0–10, on the same scale a buyer already reads on
 * `dealScore`. There is no view data in the manifest, so this is derived:
 * the zone sets the ceiling, the row's depth within its section moves the
 * listing up or down inside that zone's band, a front-of-section listing gets
 * a nudge, an obstructed one takes a real penalty.
 *
 * Deterministic, and deliberately **not** drawn from the seeded `rng` —
 * `createListingFromGroup` runs in a loop on a shared generator, so any new
 * draw there shifts every later listing's price. See CLAUDE.md.
 */

/** The best view each zone can offer, before row depth pulls it back. */
const ZONE_VIEW_CEILING: Record<string, number> = {
  'lower-box': 10,
  'club-reserved': 7.5,
  'upper-out-infield': 5,
};

/** A section the zone table doesn't place sits mid-bowl rather than nowhere. */
const UNZONED_VIEW_CEILING = 6;

/**
 * How much of a zone's ceiling the back row keeps. At 0.55 the back of the
 * lower box (5.5) still beats the front of the upper deck (5.0) — level
 * dominates row, which is how a buyer reads a venue — but the two bands touch,
 * so a front-row upper listing isn't written off.
 */
const BACK_ROW_RETENTION = 0.55;

const FRONT_OF_SECTION_BONUS = 0.4;
const OBSTRUCTED_PENALTY = 2.5;

export interface ViewScoreInput {
  sectionId: string;
  /** 1-indexed. `null` — an unmapped listing — is treated as the back row. */
  rowNumber: number | null;
  numRows: number;
  isFrontOfSection: boolean;
  isObstructed: boolean;
}

/** 1 at the front of the section, 0 at the back. */
function rowFactor(rowNumber: number | null, numRows: number): number {
  if (numRows <= 1) return 1;
  const row = rowNumber ?? numRows;
  const clamped = Math.min(Math.max(row, 1), numRows);
  return 1 - (clamped - 1) / (numRows - 1);
}

export function computeViewScore(input: ViewScoreInput): number {
  const zoneId = getZone(input.sectionId)?.id;
  const ceiling = (zoneId ? ZONE_VIEW_CEILING[zoneId] : undefined) ?? UNZONED_VIEW_CEILING;
  const factor = rowFactor(input.rowNumber, input.numRows);

  let score = ceiling * (BACK_ROW_RETENTION + (1 - BACK_ROW_RETENTION) * factor);
  if (input.isFrontOfSection) score += FRONT_OF_SECTION_BONUS;
  if (input.isObstructed) score -= OBSTRUCTED_PENALTY;

  return Math.round(Math.max(0, Math.min(10, score)) * 10) / 10;
}
