import { describe, it, expect } from 'vitest';
import { resolvePoleHover } from '../app/seatMap/behavior/rules';
import { EMPTY_HOVER } from '../app/seatMap/model/types';
import type { HoverState, Listing } from '../app/seatMap/model/types';

function makeListing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: 'L1',
    sectionId: 'S1',
    sectionLabel: '101',
    rowId: 'R1',
    rowNumber: 1,
    seatIds: [],
    price: 10000,
    seatViewUrl: '',
    perks: [],
    dealScore: 5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1000,
    delivery: { method: 'instant_download', label: 'Instant Download', description: '' },
    ...overrides,
  };
}

const pointerHover: HoverState = {
  listingId: 'L9', sectionId: 'S9', rowId: null, source: 'pointer',
};
const poleHover: HoverState = {
  listingId: 'L9', sectionId: 'S9', rowId: null, source: 'pole',
};

describe('usePolePosition', () => {
  it('exports the hook', async () => {
    const mod = await import('../app/components/usePolePosition');
    expect(mod).toHaveProperty('usePolePosition');
  });
});

describe('resolvePoleHover — setting hover', () => {
  it('does not override a pointer hover on desktop', () => {
    expect(resolvePoleHover(pointerHover, makeListing(), 'desktop')).toBe(pointerHover);
  });

  it('overrides a pointer hover on mobile', () => {
    const next = resolvePoleHover(pointerHover, makeListing(), 'mobile');
    expect(next).toMatchObject({ listingId: 'L1', sectionId: 'S1', rowId: 'R1', source: 'pole' });
  });

  it('overrides a previous pole hover on desktop', () => {
    const next = resolvePoleHover(poleHover, makeListing(), 'desktop');
    expect(next).toMatchObject({ listingId: 'L1', source: 'pole' });
  });

  it('takes over empty hover on desktop', () => {
    const next = resolvePoleHover(EMPTY_HOVER, makeListing(), 'desktop');
    expect(next).toMatchObject({ listingId: 'L1', source: 'pole' });
  });

  it('normalises a missing rowId to null', () => {
    const next = resolvePoleHover(EMPTY_HOVER, makeListing({ rowId: null }), 'desktop');
    expect(next.rowId).toBeNull();
  });
});

describe('resolvePoleHover — clearing hover', () => {
  it('does not wipe a pointer hover', () => {
    expect(resolvePoleHover(pointerHover, null, 'desktop')).toBe(pointerHover);
  });

  it('wipes a pole hover', () => {
    expect(resolvePoleHover(poleHover, null, 'desktop')).toMatchObject(EMPTY_HOVER);
  });

  it('wipes a pole hover on mobile too', () => {
    expect(resolvePoleHover(poleHover, null, 'mobile')).toMatchObject(EMPTY_HOVER);
  });

  it('leaves empty hover untouched', () => {
    expect(resolvePoleHover(EMPTY_HOVER, null, 'desktop')).toBe(EMPTY_HOVER);
  });
});
