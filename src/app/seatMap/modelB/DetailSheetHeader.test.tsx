import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Listing } from '../model/types';
import { DetailSheetHeader } from './DetailSheetHeader';

function render(overrides: Partial<Listing> = {}) {
  const listing = {
    listingId: 'l-1',
    sectionId: '214',
    sectionLabel: '214',
    rowId: '19',
    rowNumber: 19,
    seatIds: ['214:19:s5', '214:19:s6'],
    isUnmapped: false,
    ...overrides,
  } as Listing;
  return renderToStaticMarkup(
    <DetailSheetHeader listing={listing} quantity={2} onQuantityChange={() => {}} onClose={() => {}} />,
  );
}

describe('DetailSheetHeader', () => {
  it('names the section, row and seats, with the quantity', () => {
    const html = render();
    expect(html).toContain('Section 214');
    expect(html).toContain('Row 19');
    expect(html).toContain('Seats 5-6');
    expect(html).toContain('2 Tickets');
  });

  it('drops the row part entirely when the row is unknown', () => {
    const html = render({ rowNumber: null });
    expect(html).toContain('Section 214');
    expect(html).not.toContain('Row');
  });
});
