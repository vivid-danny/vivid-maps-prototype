import type { Listing } from '../model/types';
import { formatPrice, PERK_LABELS } from '../behavior/utils';
import { getZone } from '../model/zones';

/**
 * The attribute rows of model C's compare table, in the order they are read.
 *
 * Every column is built from this same list, which is what keeps the table
 * aligned: a listing that lacks a value yields an `absent` cell rather than a
 * missing row, so the columns never fall out of register with the pinned label
 * column beside them. That alignment is the whole point of the table, and
 * `compareRows.test.ts` guards it.
 */
export const COMPARE_ROW_KEYS = [
  'price',
  'fees',
  'dealScore',
  'viewScore',
  'sightline',
  'zone',
  'available',
  'together',
  'delivery',
  'perks',
] as const;

export type CompareRowKey = (typeof COMPARE_ROW_KEYS)[number];

/**
 * `absent` is not the same as `bool: false`. "No perks listed" is a gap in what
 * the seller told us; "not seated together" is a fact about the tickets. The
 * table renders the first as an em-dash and the second as an unticked row.
 */
export type CompareRowValue =
  | { kind: 'text'; text: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'absent' };

export interface CompareRow {
  key: CompareRowKey;
  label: string;
  value: CompareRowValue;
}

/** What the pinned left column reads, per row. */
export const COMPARE_ROW_LABELS: Record<CompareRowKey, string> = {
  price: 'Price',
  fees: 'Fees',
  dealScore: 'Deal Score',
  viewScore: 'View Score',
  sightline: 'Sightline',
  zone: 'Zone',
  available: 'Available',
  together: 'Together',
  delivery: 'Delivery',
  perks: 'Perks',
};

const text = (value: string): CompareRowValue => ({ kind: 'text', text: value });
const bool = (value: boolean): CompareRowValue => ({ kind: 'bool', value });
const ABSENT: CompareRowValue = { kind: 'absent' };

function valueFor(key: CompareRowKey, listing: Listing): CompareRowValue {
  switch (key) {
    case 'price':
      return text(formatPrice(listing.price));
    case 'fees':
      return text(formatPrice(listing.feePerTicket));
    case 'dealScore':
      return text(listing.dealScore.toFixed(1));
    case 'viewScore':
      return text(listing.viewScore.toFixed(1));
    // Named rather than scored: "Obstructed" is what a buyer is deciding about,
    // and viewScore already carries the number.
    case 'sightline':
      return text(listing.isObstructed ? 'Obstructed' : 'Clear');
    // Structural polygons (996, 998, 1000) belong to no zone at all — there is
    // deliberately no catch-all in `model/zones.ts`.
    case 'zone': {
      const zone = getZone(listing.sectionId);
      return zone ? text(zone.label) : ABSENT;
    }
    case 'available':
      return text(`${listing.quantityAvailable} ${listing.quantityAvailable === 1 ? 'ticket' : 'tickets'}`);
    // A single ticket cannot be seated with anything, so this is false rather
    // than absent — the same gate `TicketDetail` uses to show the section at all.
    case 'together':
      return bool(listing.quantityAvailable > 1);
    case 'delivery':
      return text(listing.delivery.label);
    case 'perks':
      return listing.perks.length === 0
        ? ABSENT
        : text(listing.perks.map((perk) => PERK_LABELS[perk]).join(', '));
  }
}

export function compareRows(listing: Listing): CompareRow[] {
  return COMPARE_ROW_KEYS.map((key) => ({
    key,
    label: COMPARE_ROW_LABELS[key],
    value: valueFor(key, listing),
  }));
}
