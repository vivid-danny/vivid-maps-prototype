import { SHAPES_BY_ZONE, ZONE_NAME } from '../data/venue';
import type { Filters, ZoneId, ZoneListing } from '../types';
import { isDisplayable, passesFilters } from './visibility';

/**
 * One price pin. A pin stands for either a single section or a group of them —
 * a whole zone, or the part of a zone the buyer hasn't singled out — but always
 * hangs off a real section, because a zone's own centroid can land on the pitch
 * (VIP is VIP1 at one end, VIP2 at the other, and a corner of AU4).
 */
export interface ZonePin {
  /** Stable across renders so the map can reuse the marker. */
  key: string;
  /** The section the tail tip sits on. */
  anchorShapeId: string;
  price: number;
  /** What the pin is of; the map formats it into the aria-label with the price. */
  name: string;
  /** What clicking it selects. */
  target: { kind: 'shape'; shapeId: string } | { kind: 'zone'; zoneId: ZoneId };
}

export interface PinContext {
  /** Sections the buyer picked one at a time. */
  selectedShapeIds: string[];
  /** Zones under a chip pick or the pointer — these collapse to one pin. */
  collapsedZoneIds: ZoneId[];
  /** When set and inside a group, its price is what that group's pin shows. */
  selectedListingId: string | null;
}

/**
 * Which listing a pin speaks for: the one the buyer has open, when it is inside
 * the group, otherwise the cheapest in it.
 *
 * Zone-only listings are excluded outright. A pin is a claim about the section
 * it sits on, and a listing with no section gives us nowhere to put one — the
 * zone's fill already says where that inventory is.
 */
function pinnableWinner(
  listings: ZoneListing[],
  selectedListingId: string | null,
): ZoneListing | null {
  const pinnable = listings.filter((l) => l.shapeId !== null);
  if (pinnable.length === 0) return null;
  const selected = pinnable.find((l) => l.listingId === selectedListingId);
  if (selected) return selected;
  return pinnable.reduce((a, b) => (a.price <= b.price ? a : b));
}

/**
 * Price pins for the current selection.
 *
 * A section the buyer picked keeps its own pin. Everything else in a touched
 * zone collapses into a single pin, because a highlight that covers a region
 * wants one price for the region, not one per section inside it.
 *
 * Invariant: every pin is priced from a listing that names a section, and sits
 * on that listing's own section. A section with no section-level inventory
 * therefore never carries a pin, whatever its zone holds.
 */
export function buildPins(
  listings: ZoneListing[],
  filters: Filters,
  context: PinContext,
): ZonePin[] {
  const visible = listings.filter((l) => isDisplayable(l) && passesFilters(l, filters));
  const selected = new Set(context.selectedShapeIds);
  const collapsed = new Set(context.collapsedZoneIds);
  const pins: ZonePin[] = [];

  for (const [zoneId, shapes] of SHAPES_BY_ZONE) {
    const inZone = visible.filter((l) => l.zoneId === zoneId);
    const pickedHere = shapes.filter((shape) => selected.has(shape.shapeId));

    // A zone the pointer or a chip has claimed: one price for the whole thing.
    if (collapsed.has(zoneId)) {
      const winner = pinnableWinner(inZone, context.selectedListingId);
      if (winner?.shapeId) {
        pins.push({
          key: `zone:${zoneId}`,
          anchorShapeId: winner.shapeId,
          price: winner.price,
          name: ZONE_NAME[zoneId],
          target: { kind: 'zone', zoneId },
        });
      }
      continue;
    }

    if (pickedHere.length > 0) {
      // Each explicitly picked section keeps its own pin...
      for (const shape of pickedHere) {
        const here = inZone.filter((l) => l.shapeId === shape.shapeId);
        const winner = pinnableWinner(here, context.selectedListingId);
        if (!winner) continue;
        pins.push({
          key: `shape:${shape.shapeId}`,
          anchorShapeId: shape.shapeId,
          price: winner.price,
          name: `Section ${shape.sectionLabel}`,
          target: { kind: 'shape', shapeId: shape.shapeId },
        });
      }

      // ...and the rest of its zone collapses, mirroring the list's second tier.
      const rest = inZone.filter((l) => l.shapeId && !selected.has(l.shapeId));
      const winner = pinnableWinner(rest, context.selectedListingId);
      if (winner?.shapeId) {
        pins.push({
          key: `zone-rest:${zoneId}`,
          anchorShapeId: winner.shapeId,
          price: winner.price,
          name: `Elsewhere in ${ZONE_NAME[zoneId]}`,
          target: { kind: 'zone', zoneId },
        });
      }
      continue;
    }

    // Untouched zone: a pin per section that has section-level inventory.
    for (const shape of shapes) {
      const here = inZone.filter((l) => l.shapeId === shape.shapeId);
      const winner = pinnableWinner(here, context.selectedListingId);
      if (!winner) continue;
      pins.push({
        key: `shape:${shape.shapeId}`,
        anchorShapeId: shape.shapeId,
        price: winner.price,
        name: `Section ${shape.sectionLabel}`,
        target: { kind: 'shape', shapeId: shape.shapeId },
      });
    }
  }

  return pins;
}
