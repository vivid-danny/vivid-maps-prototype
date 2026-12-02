import { describe, expect, it } from 'vitest';
import { resolveChipLabel } from './FilterDropdown';

describe('resolveChipLabel', () => {
  it('reads as the filter name when nothing is selected', () => {
    expect(resolveChipLabel('Zones', [], 'flex-1')).toBe('Zones');
  });

  it('reads as the option itself on the mobile row, which can hold it', () => {
    expect(resolveChipLabel('Zones', ['Club Reserved'], 'shrink-0')).toBe('Club Reserved');
  });

  /**
   * Desktop sizes chips to share the row — `flex-1` equally, `grow` once the
   * compare chip or "Find my seats" has taken its space. Neither fits "Club
   * Reserved", and "Club Reser…" says less than the count plus the filter's own
   * name does.
   */
  it.each(['flex-1', 'grow'])('falls back to the count with %s sizing', (sizing) => {
    expect(resolveChipLabel('Zones', ['Club Reserved'], sizing)).toBe('Zones (1)');
  });

  it('reads as a count whenever more than one is selected', () => {
    expect(resolveChipLabel('Perks', ['Aisle', 'VIP'], 'shrink-0')).toBe('Perks (2)');
    expect(resolveChipLabel('Perks', ['Aisle', 'VIP'], 'flex-1')).toBe('Perks (2)');
  });
});
