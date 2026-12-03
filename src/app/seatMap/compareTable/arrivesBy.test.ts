import { describe, expect, it } from 'vitest';
import type { DeliveryMethod, Listing } from '../model/types';
import { ARRIVAL_WINDOW_DAYS, arrivesByLabel, parseEventDate } from './arrivesBy';

const EVENT_DATE = 'Sat, Jul 5, 2025 at 4:05pm';

function listing(id: string, method: DeliveryMethod = 'mobile_transfer'): Listing {
  return {
    listingId: id,
    sectionId: '214',
    sectionLabel: '214',
    rowId: '19',
    rowNumber: 19,
    seatIds: ['214:19:s5', '214:19:s6'],
    price: 10_000,
    seatViewUrl: '',
    perks: [],
    dealScore: 5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1_000,
    delivery: { method, label: method, description: '' },
  };
}

/** Whole days between a formatted "Wed, Jul 2" label and the event, read in the event's year. */
function daysBefore(event: Date, label: string): number {
  const withYear = new Date(`${label.replace(/^[A-Za-z]{3}, /, '')}, ${event.getFullYear()}`);
  return Math.round((event.getTime() - withYear.getTime()) / 86_400_000);
}

describe('parseEventDate', () => {
  it('reads the date portion of the display string', () => {
    const parsed = parseEventDate(EVENT_DATE);
    expect(parsed?.getFullYear()).toBe(2025);
    expect(parsed?.getMonth()).toBe(6);
    expect(parsed?.getDate()).toBe(5);
  });

  it('returns null for a string it cannot read', () => {
    expect(parseEventDate('sometime next year')).toBeNull();
  });
});

describe('arrivesByLabel', () => {
  it('characterization: pins the exact label for a known listing', () => {
    expect(arrivesByLabel(listing('l-1'), EVENT_DATE)).toBe('Tue, Jul 1');
  });

  it('behavior: formats as weekday, short month and day with no year', () => {
    expect(arrivesByLabel(listing('l-1'), EVENT_DATE)).toMatch(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/);
  });

  it('behavior: is stable across calls for the same listing', () => {
    expect(arrivesByLabel(listing('l-1'), EVENT_DATE)).toBe(arrivesByLabel(listing('l-1'), EVENT_DATE));
  });

  it.each([['instant_download' as const], ['mobile_transfer' as const]])(
    'behavior: lands inside the %s window',
    (method) => {
      const [min, max] = ARRIVAL_WINDOW_DAYS[method];
      const event = parseEventDate(EVENT_DATE)!;
      for (const id of ['l-1', 'l-2', 'l-3', 'l-4', 'l-5', 'l-6', 'l-7']) {
        const days = daysBefore(event, arrivesByLabel(listing(id, method), EVENT_DATE));
        expect(days).toBeGreaterThanOrEqual(min);
        expect(days).toBeLessThanOrEqual(max);
      }
    },
  );

  it('behavior: never has instant download arrive later than the slowest transfer', () => {
    expect(ARRIVAL_WINDOW_DAYS.instant_download[1]).toBeLessThanOrEqual(
      ARRIVAL_WINDOW_DAYS.mobile_transfer[1],
    );
  });

  it('behavior: falls back to an em dash when the event date is unreadable', () => {
    expect(arrivesByLabel(listing('l-1'), 'sometime next year')).toBe('—');
  });
});
