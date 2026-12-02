import type { Listing } from './types';

/**
 * A zone is a named collection of sections — the grouping the venue map paints
 * and the Zones filter offers. This table is the single source of truth: the
 * id travels on `SectionConfig.zone`, the label is what the buyer reads, and
 * the color is both the map fill under the `zone` theme and the dot in the
 * filter menu.
 */
export interface Zone {
  id: string;
  label: string;
  color: string;
}

export const ZONES: Zone[] = [
  { id: 'lower-box', label: 'Lower Box', color: '#D45196' },
  { id: 'club-reserved', label: 'Club Reserved', color: '#30C096' },
  { id: 'upper-out-infield', label: 'Upper Out/Infield', color: '#4C85D0' },
];

const ZONE_BY_ID = new Map(ZONES.map((zone) => [zone.id, zone]));

/**
 * Camden Yards numbers its sections by level, so the level is recoverable from
 * the id. Sections outside these ranges — 996, 998 and 1000, which carry no
 * rows in the manifest and are really the field outline — have no zone at all.
 * There is deliberately no catch-all zone to exclude from the menu later.
 */
function zoneIdForSectionNumber(num: number): string | undefined {
  if (num >= 1 && num <= 98) return 'lower-box';
  if (num >= 200 && num <= 299) return 'club-reserved';
  if (num >= 300 && num <= 400) return 'upper-out-infield';
  return undefined;
}

/** Venues whose sections are named rather than numbered still resolve. */
function zoneIdForSectionName(sectionId: string): string | undefined {
  const name = sectionId.toLowerCase();
  if (/vip|suite|premium|club/.test(name)) return 'club-reserved';
  if (/field|floor|pit/.test(name)) return 'lower-box';
  if (/mezzanine|loge|terrace|upper|bleacher|nosebleed/.test(name)) return 'upper-out-infield';
  return undefined;
}

export function getZone(sectionId: string): Zone | undefined {
  const num = parseInt(sectionId, 10);
  const id = Number.isNaN(num) ? zoneIdForSectionName(sectionId) : zoneIdForSectionNumber(num);
  return id ? ZONE_BY_ID.get(id) : undefined;
}

/**
 * The zones a buyer can actually pick, derived from the listings rather than
 * declared. Callers pass the unfiltered set, so the menu doesn't shrink as the
 * buyer narrows.
 */
export function getAvailableZones(listings: Listing[]): Zone[] {
  const present = new Set<string>();
  for (const listing of listings) {
    const zone = getZone(listing.sectionId);
    if (zone) present.add(zone.id);
  }
  return ZONES.filter((zone) => present.has(zone.id));
}
