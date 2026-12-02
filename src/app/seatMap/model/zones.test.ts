import { describe, expect, it } from 'vitest';
import type { Listing } from './types';
import { getAvailableZones, getZone } from './zones';

const listing = (sectionId: string) => ({ sectionId }) as Listing;

describe('getZone', () => {
  it.each([
    ['1', 'lower-box'],
    ['98', 'lower-box'],
    ['204', 'club-reserved'],
    ['299', 'club-reserved'],
    ['306', 'upper-out-infield'],
    ['400', 'upper-out-infield'],
  ])('maps section %s to %s', (sectionId, zoneId) => {
    expect(getZone(sectionId)?.id).toBe(zoneId);
  });

  it.each(['996', '998', '1000', '99', '150'])('has no zone for section %s', (sectionId) => {
    expect(getZone(sectionId)).toBeUndefined();
  });

  it('resolves non-numeric section names by pattern', () => {
    expect(getZone('Club Level')?.id).toBe('club-reserved');
    expect(getZone('Upper Terrace')?.id).toBe('upper-out-infield');
  });

  it('has no zone for an unrecognizable section name', () => {
    expect(getZone('Press Box')).toBeUndefined();
  });
});

describe('getAvailableZones', () => {
  it('returns only zones with listings behind them, in table order', () => {
    const listings = [listing('306'), listing('1')];

    expect(getAvailableZones(listings).map((zone) => zone.id)).toEqual([
      'lower-box',
      'upper-out-infield',
    ]);
  });

  it('omits sections with no zone', () => {
    expect(getAvailableZones([listing('996')])).toEqual([]);
  });
});
