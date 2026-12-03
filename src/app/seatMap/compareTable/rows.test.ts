import { describe, expect, it } from 'vitest';
import type { DeliveryInfo, DeliveryMethod, Listing } from '../model/types';
import { COMPARE_ROWS, compareCell } from './rows';

const EVENT_DATE = 'Sat, Jul 5, 2025 at 4:05pm';

function delivery(method: DeliveryMethod): DeliveryInfo {
  return { method, label: method, description: '' };
}

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: 'l-1',
    sectionId: '214',
    sectionLabel: '214',
    rowId: '19',
    rowNumber: 19,
    seatIds: ['214:19:s5', '214:19:s6'],
    price: 10_000,
    seatViewUrl: '',
    perks: [],
    dealScore: 7,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1_000,
    delivery: delivery('mobile_transfer'),
    ...overrides,
  };
}

describe('COMPARE_ROWS', () => {
  it('lists the eleven attributes in Figma order', () => {
    expect(COMPARE_ROWS.map((row) => row.key)).toEqual([
      'seatView', 'location', 'price', 'dealScore', 'section',
      'rowSeats', 'delivery', 'arrivesBy', 'clearView',
      'seatedTogether', 'instantDelivery',
    ]);
  });

  it('uses the spec labels', () => {
    expect(COMPARE_ROWS.map((row) => row.label)).toEqual([
      'Seat view', 'Location', 'Price', 'Deal score', 'Section', 'Row & seats',
      'Delivery', 'Arrives by', 'Clear view', 'Seated together', 'Instant delivery',
    ]);
  });
});

describe('compareCell', () => {
  it('prints the price without breaking out the fee', () => {
    expect(compareCell('price', listing({ price: 51600, feePerTicket: 900 }), EVENT_DATE))
      .toEqual({ kind: 'price', amount: '$516' });
  });

  it('keeps a deal score at the 6.0 floor', () => {
    expect(compareCell('dealScore', listing({ dealScore: 6 }), EVENT_DATE))
      .toEqual({ kind: 'dealScore', score: 6 });
  });

  it('falls back to an em dash below the pill floor', () => {
    expect(compareCell('dealScore', listing({ dealScore: 5.9 }), EVENT_DATE))
      .toEqual({ kind: 'text', value: '—' });
  });

  it('joins row and seats', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: 19, seatIds: ['214:19:s5', '214:19:s6'] }), EVENT_DATE))
      .toEqual({ kind: 'text', value: 'Row 19 · Seats 5-6' });
  });

  it('drops the row part when the listing has no row', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: null, seatIds: ['214:19:s5'] }), EVENT_DATE))
      .toEqual({ kind: 'text', value: 'Seat 5' });
  });

  it('is an em dash when neither row nor seats are known', () => {
    expect(compareCell('rowSeats', listing({ rowNumber: null, seatIds: [], isUnmapped: true }), EVENT_DATE))
      .toEqual({ kind: 'text', value: '—' });
  });

  it.each([
    ['clearView', { isObstructed: true }, false],
    ['clearView', { isObstructed: false }, true],
    ['seatedTogether', { quantityAvailable: 1 }, false],
    ['seatedTogether', { quantityAvailable: 2 }, true],
  ] as const)('derives the %s check', (key, overrides, on) => {
    expect(compareCell(key, listing(overrides), EVENT_DATE)).toEqual({ kind: 'check', on });
  });

  it.each([
    ['instant_download' as const, true],
    ['mobile_transfer' as const, false],
  ])('marks instant delivery for %s', (method, on) => {
    expect(compareCell('instantDelivery', listing({ delivery: delivery(method) }), EVENT_DATE))
      .toEqual({ kind: 'check', on });
  });
});
