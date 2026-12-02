import { describe, expect, it } from 'vitest';
import { resolveChipLabel } from './FilterDropdown';

describe('resolveChipLabel', () => {
  it('reads as the filter name when nothing is selected', () => {
    expect(resolveChipLabel('Zones', 0)).toBe('Zones');
  });

  /**
   * Every chip reports the same thing — how many of its own options are on —
   * so a buyer reads the row the same way whichever filter they opened.
   */
  it('reads as the filter name and its count once anything is selected', () => {
    expect(resolveChipLabel('Zones', 1)).toBe('Zones (1)');
    expect(resolveChipLabel('Perks', 2)).toBe('Perks (2)');
    expect(resolveChipLabel('Price', 1)).toBe('Price (1)');
  });
});
