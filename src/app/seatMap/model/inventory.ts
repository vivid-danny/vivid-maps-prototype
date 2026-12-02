import type { Listing, SectionInventory } from './types';

/**
 * How much is left in a section, as three bands. A listing carries its own
 * `quantityAvailable`, but "about to sell out" is a question about the section
 * around it, and a decision-tree predicate only ever sees one listing — so the
 * answer has to travel on the listing.
 *
 * The bands are quartiles of the venue's own distribution rather than fixed
 * seat counts: bottom quarter `low`, top quarter `high`, the middle half
 * `medium`. A venue with a different inventory profile self-calibrates instead
 * of landing entirely in one band.
 */

export function seatsRemaining(listings: Listing[]): number {
  return listings.reduce((total, listing) => total + listing.quantityAvailable, 0);
}

/** Section id → band, from the seats remaining in each section. */
export function sectionInventoryTiers(
  listingsBySection: Map<string, Listing[]>,
): Map<string, SectionInventory> {
  const totals = [...listingsBySection.entries()].map(
    ([sectionId, listings]) => [sectionId, seatsRemaining(listings)] as const,
  );
  const sorted = totals.map(([, seats]) => seats).sort((a, b) => a - b);

  const quantile = (fraction: number): number => {
    if (sorted.length === 0) return 0;
    const index = Math.min(sorted.length - 1, Math.floor(sorted.length * fraction));
    return sorted[index]!;
  };
  const lowCutoff = quantile(0.25);
  const highCutoff = quantile(0.75);

  const tiers = new Map<string, SectionInventory>();
  for (const [sectionId, seats] of totals) {
    const tier: SectionInventory =
      seats <= lowCutoff ? 'low' : seats >= highCutoff ? 'high' : 'medium';
    tiers.set(sectionId, tier);
  }
  return tiers;
}

/** Stamps the band onto every listing in place, once the sections are known. */
export function assignSectionInventory(listingsBySection: Map<string, Listing[]>): void {
  const tiers = sectionInventoryTiers(listingsBySection);
  for (const [sectionId, listings] of listingsBySection) {
    const tier = tiers.get(sectionId) ?? 'medium';
    for (const listing of listings) listing.sectionInventory = tier;
  }
}
