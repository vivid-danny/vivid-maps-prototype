import { describe, expect, it } from 'vitest';
import { ZONE_LISTINGS } from '../data/listings';
import { SHAPES_BY_ZONE } from '../data/venue';
import { buildPins, type PinContext } from './pins';
import type { Filters } from '../types';

const NO_FILTER: Filters = { quantity: 1, priceMin: 0, priceMax: Number.MAX_SAFE_INTEGER };
const NOTHING: PinContext = {
  selectedShapeIds: [],
  collapsedZoneIds: [],
  selectedListingId: null,
};

const LLC = 'longside-lower-central';
const llcShapes = (SHAPES_BY_ZONE.get(LLC) ?? []).map((s) => s.shapeId);
const cheapestIn = (predicate: (l: (typeof ZONE_LISTINGS)[number]) => boolean) =>
  Math.min(...ZONE_LISTINGS.filter(predicate).map((l) => l.price));
/** Only listings that name a section can carry a pin. */
const sectioned = (l: (typeof ZONE_LISTINGS)[number]) => l.shapeId !== null;

describe('pins with nothing selected', () => {
  it('gives every section with section-level inventory its own pin', () => {
    const pins = buildPins(ZONE_LISTINGS, NO_FILTER, NOTHING);
    const keys = pins.map((p) => p.key);
    expect(keys).toContain('shape:119');
    // 121 and VIP2 have no sectioned listings, so nothing to price.
    expect(keys).not.toContain('shape:121');
    expect(keys).not.toContain('shape:VIP2');
    expect(pins.every((p) => p.target.kind === 'shape')).toBe(true);
  });

  it('prices a section pin from that section only', () => {
    const pins = buildPins(ZONE_LISTINGS, NO_FILTER, NOTHING);
    expect(pins.find((p) => p.key === 'shape:119')!.price).toBe(
      cheapestIn((l) => l.shapeId === '119'),
    );
  });
});

describe('a zone the highlight covers whole', () => {
  const pins = buildPins(ZONE_LISTINGS, NO_FILTER, { ...NOTHING, collapsedZoneIds: [LLC] });

  it('collapses to exactly one pin for the zone', () => {
    const inZone = pins.filter(
      (p) => p.key === `zone:${LLC}` || llcShapes.includes(p.anchorShapeId),
    );
    expect(inZone).toHaveLength(1);
    expect(inZone[0]!.key).toBe(`zone:${LLC}`);
    expect(inZone[0]!.target).toEqual({ kind: 'zone', zoneId: LLC });
  });

  it('prices it from the cheapest section-level listing, skipping zone-only', () => {
    const pin = pins.find((p) => p.key === `zone:${LLC}`)!;
    expect(pin.price).toBe(cheapestIn((l) => l.zoneId === LLC && sectioned(l)));
    // The zone's true cheapest is a zone-only listing, which has nowhere to sit.
    expect(cheapestIn((l) => l.zoneId === LLC)).toBeLessThan(pin.price);
  });

  it('sits on the section of the listing it is pricing', () => {
    const pin = pins.find((p) => p.key === `zone:${LLC}`)!;
    const onAnchor = ZONE_LISTINGS.filter((l) => l.shapeId === pin.anchorShapeId);
    expect(Math.min(...onAnchor.map((l) => l.price))).toBe(pin.price);
  });

  it('leaves untouched zones alone', () => {
    expect(pins.some((p) => p.key === 'shape:AL3')).toBe(true);
  });

  it('shows the open listing instead of the cheapest, when there is one', () => {
    const dearest = ZONE_LISTINGS.filter((l) => l.zoneId === LLC && sectioned(l)).reduce((a, b) =>
      a.price >= b.price ? a : b,
    );
    const withSelection = buildPins(ZONE_LISTINGS, NO_FILTER, {
      ...NOTHING,
      collapsedZoneIds: [LLC],
      selectedListingId: dearest.listingId,
    });
    expect(withSelection.find((p) => p.key === `zone:${LLC}`)!.price).toBe(dearest.price);
  });
});

describe('a section picked on its own', () => {
  const pins = buildPins(ZONE_LISTINGS, NO_FILTER, { ...NOTHING, selectedShapeIds: ['119'] });

  it('keeps that section its own pin and collapses the rest of its zone', () => {
    const inZone = pins.filter((p) => llcShapes.includes(p.anchorShapeId));
    expect(inZone.map((p) => p.key).sort()).toEqual(['shape:119', `zone-rest:${LLC}`]);
  });

  it('prices the remainder from the other sections, not from zone-only inventory', () => {
    const rest = pins.find((p) => p.key === `zone-rest:${LLC}`)!;
    expect(rest.price).toBe(
      cheapestIn((l) => l.zoneId === LLC && sectioned(l) && l.shapeId !== '119'),
    );
    expect(rest.name).toBe('Elsewhere in Longside Lower Central');
  });

  it('anchors every pin to a real section of the venue', () => {
    expect(pins.every((p) => p.anchorShapeId.length > 0)).toBe(true);
    const rest = pins.find((p) => p.key === `zone-rest:${LLC}`)!;
    expect(llcShapes).toContain(rest.anchorShapeId);
  });
});

describe('a non-contiguous zone', () => {
  it('still anchors its single pin to one of its own sections', () => {
    const pins = buildPins(ZONE_LISTINGS, NO_FILTER, { ...NOTHING, collapsedZoneIds: ['vip'] });
    const pin = pins.find((p) => p.key === 'zone:vip')!;
    const vipShapes = (SHAPES_BY_ZONE.get('vip') ?? []).map((s) => s.shapeId);
    expect(vipShapes).toContain(pin.anchorShapeId);
  });
});

describe('zone-only inventory never carries a pin', () => {
  it('leaves an empty selected section bare, whatever its zone holds', () => {
    // AL1 has no section-level listings, but Shortside Lower's cheapest is a
    // zone-only listing — which used to get pinned onto AL1 at that price.
    expect(ZONE_LISTINGS.filter((l) => l.shapeId === 'AL1')).toHaveLength(0);
    const pins = buildPins(ZONE_LISTINGS, NO_FILTER, {
      ...NOTHING,
      selectedShapeIds: ['AL1'],
    });
    expect(pins.some((p) => p.anchorShapeId === 'AL1')).toBe(false);
  });

  it('never prices any pin from a listing without a section', () => {
    const contexts: PinContext[] = [
      NOTHING,
      { ...NOTHING, selectedShapeIds: ['AL1'] },
      { ...NOTHING, selectedShapeIds: ['119'] },
      { ...NOTHING, collapsedZoneIds: ['shortside-lower'] },
      { ...NOTHING, collapsedZoneIds: [LLC, 'vip'] },
    ];
    for (const context of contexts) {
      for (const pin of buildPins(ZONE_LISTINGS, NO_FILTER, context)) {
        // Some listing in the anchor's own section must actually cost this.
        const onAnchor = ZONE_LISTINGS.filter((l) => l.shapeId === pin.anchorShapeId);
        expect(onAnchor.some((l) => l.price === pin.price)).toBe(true);
      }
    }
  });
});

describe('filters', () => {
  it('prices pins from filtered inventory only', () => {
    const filters: Filters = { quantity: 1, priceMin: 0, priceMax: 40_000 };
    const pins = buildPins(ZONE_LISTINGS, filters, { ...NOTHING, collapsedZoneIds: [LLC] });
    const pin = pins.find((p) => p.key === `zone:${LLC}`);
    if (pin) expect(pin.price).toBeLessThanOrEqual(40_000);
    expect(pins.every((p) => p.price <= 40_000)).toBe(true);
  });
});
