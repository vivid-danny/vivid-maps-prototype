import { describe, expect, it } from 'vitest';
import { computeViewScore } from './viewScore';

const base = {
  sectionId: '20',
  rowNumber: 1,
  numRows: 20,
  isFrontOfSection: false,
  isObstructed: false,
};

describe('computeViewScore', () => {
  it('ranks the levels in the order a buyer reads them', () => {
    const lowerBox = computeViewScore({ ...base, sectionId: '20' });
    const club = computeViewScore({ ...base, sectionId: '220' });
    const upper = computeViewScore({ ...base, sectionId: '320' });
    expect(lowerBox).toBeGreaterThan(club);
    expect(club).toBeGreaterThan(upper);
  });

  it('falls back to mid-bowl for a section outside the zone table', () => {
    const structural = computeViewScore({ ...base, sectionId: '998' });
    expect(structural).toBeGreaterThan(computeViewScore({ ...base, sectionId: '320' }));
    expect(structural).toBeLessThan(computeViewScore({ ...base, sectionId: '20' }));
  });

  it('pulls a listing back as its row gets deeper', () => {
    const front = computeViewScore({ ...base, rowNumber: 1 });
    const middle = computeViewScore({ ...base, rowNumber: 10 });
    const back = computeViewScore({ ...base, rowNumber: 20 });
    expect(front).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(back);
  });

  it('keeps the back of the lower box ahead of the front of the upper deck', () => {
    const lowerBoxBack = computeViewScore({ ...base, sectionId: '20', rowNumber: 20 });
    const upperFront = computeViewScore({ ...base, sectionId: '320', rowNumber: 1 });
    expect(lowerBoxBack).toBeGreaterThan(upperFront);
  });

  it('treats an unmapped listing as the back row', () => {
    expect(computeViewScore({ ...base, rowNumber: null })).toBe(
      computeViewScore({ ...base, rowNumber: 20 }),
    );
  });

  it('nudges a front-of-section listing up and clamps at 10', () => {
    const plain = computeViewScore({ ...base, sectionId: '320', isFrontOfSection: false });
    const front = computeViewScore({ ...base, sectionId: '320', isFrontOfSection: true });
    expect(front).toBeGreaterThan(plain);
    expect(computeViewScore({ ...base, sectionId: '20', isFrontOfSection: true })).toBe(10);
  });

  it('charges a real penalty for an obstruction', () => {
    const clear = computeViewScore({ ...base, sectionId: '20' });
    const blocked = computeViewScore({ ...base, sectionId: '20', isObstructed: true });
    expect(clear - blocked).toBeGreaterThanOrEqual(2);
  });

  it('never leaves the 0–10 scale', () => {
    const worst = computeViewScore({
      sectionId: '320',
      rowNumber: 40,
      numRows: 40,
      isFrontOfSection: false,
      isObstructed: true,
    });
    expect(worst).toBeGreaterThanOrEqual(0);
    expect(worst).toBeLessThanOrEqual(10);
  });

  it('gives a one-row section the full ceiling', () => {
    expect(computeViewScore({ ...base, sectionId: '20', numRows: 1 })).toBe(10);
  });
});
