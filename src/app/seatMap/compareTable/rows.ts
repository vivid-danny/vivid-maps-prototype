import { listingSeatLabel } from '../behavior/seatNumbers';
import { formatPrice } from '../behavior/utils';
import type { Listing } from '../model/types';
import { arrivesByLabel } from './arrivesBy';

export type CompareRowKey =
  | 'seatView' | 'location' | 'price' | 'dealScore' | 'section'
  | 'rowSeats' | 'delivery' | 'arrivesBy' | 'clearView'
  | 'seatedTogether' | 'instantDelivery';

export interface CompareRow {
  key: CompareRowKey;
  label: string;
}

export const COMPARE_ROWS: readonly CompareRow[] = [
  { key: 'seatView', label: 'Seat view' },
  { key: 'location', label: 'Location' },
  { key: 'price', label: 'Price' },
  { key: 'dealScore', label: 'Deal score' },
  { key: 'section', label: 'Section' },
  { key: 'rowSeats', label: 'Row & seats' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'arrivesBy', label: 'Arrives by' },
  { key: 'clearView', label: 'Clear view' },
  { key: 'seatedTogether', label: 'Seated together' },
  { key: 'instantDelivery', label: 'Instant delivery' },
];

export type CompareCell =
  | { kind: 'seatView'; url: string; alt: string }
  | { kind: 'miniPlan'; sectionId: string }
  | { kind: 'price'; amount: string }
  | { kind: 'dealScore'; score: number }
  | { kind: 'check'; on: boolean }
  | { kind: 'text'; value: string };

const EMPTY = '—';
/** `DealScorePill` renders nothing below this score. */
const DEAL_SCORE_FLOOR = 6;

export function compareCell(key: CompareRowKey, listing: Listing, eventDate: string): CompareCell {
  switch (key) {
    case 'seatView':
      return { kind: 'seatView', url: listing.seatViewUrl, alt: `View from section ${listing.sectionLabel}` };
    case 'location':
      return { kind: 'miniPlan', sectionId: listing.sectionId };
    case 'price':
      return { kind: 'price', amount: formatPrice(listing.price) };
    case 'dealScore':
      return listing.dealScore >= DEAL_SCORE_FLOOR
        ? { kind: 'dealScore', score: listing.dealScore }
        : { kind: 'text', value: EMPTY };
    case 'section':
      return { kind: 'text', value: listing.sectionLabel };
    case 'rowSeats': {
      const parts = [
        listing.rowNumber === null ? null : `Row ${listing.rowNumber}`,
        listingSeatLabel(listing),
      ].filter((part): part is string => part !== null);
      return { kind: 'text', value: parts.length > 0 ? parts.join(' · ') : EMPTY };
    }
    case 'delivery':
      return { kind: 'text', value: listing.delivery.label };
    case 'arrivesBy':
      return { kind: 'text', value: arrivesByLabel(listing, eventDate) };
    case 'clearView':
      return { kind: 'check', on: !listing.isObstructed };
    case 'seatedTogether':
      return { kind: 'check', on: listing.quantityAvailable > 1 };
    case 'instantDelivery':
      return { kind: 'check', on: listing.delivery.method === 'instant_download' };
  }
}
