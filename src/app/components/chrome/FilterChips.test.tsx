import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FilterChips } from './FilterChips';

function props(overrides: Partial<Parameters<typeof FilterChips>[0]> = {}) {
  return { onOpenComparison: vi.fn(), ...overrides };
}

describe('FilterChips compare chip', () => {
  it('shows no compare chip before anything is saved', () => {
    for (const model of ['a', 'c'] as const) {
      expect(renderToStaticMarkup(<FilterChips {...props({ comparisonModel: model, comparedCount: 0 })} />))
        .not.toContain('Compare');
    }
  });

  it('names the chip with its count under model C', () => {
    expect(renderToStaticMarkup(<FilterChips {...props({ comparisonModel: 'c', comparedCount: 2 })} />))
      .toContain('Compare (2)');
  });

  it('names the chip under model C on mobile too', () => {
    expect(
      renderToStaticMarkup(
        <FilterChips {...props({ comparisonModel: 'c', comparedCount: 2, variant: 'mobile' })} />,
      ),
    ).toContain('Compare (2)');
  });

  it('keeps model A on a bare count', () => {
    const html = renderToStaticMarkup(<FilterChips {...props({ comparisonModel: 'a', comparedCount: 2 })} />);
    expect(html).not.toContain('Compare (2)');
    expect(html).toContain('aria-label="Compare 2 listings"');
  });

  it('puts model C\'s compare chip second on mobile, right after All Filters', () => {
    const html = renderToStaticMarkup(
      <FilterChips {...props({ comparisonModel: 'c', comparedCount: 2, variant: 'mobile' })} />,
    );
    const filters = html.indexOf('aria-label="Filters"');
    const compare = html.indexOf('title="Open comparison"');
    const price = html.indexOf('Price');
    expect(filters).toBeGreaterThan(-1);
    expect(compare).toBeGreaterThan(filters);
    expect(compare).toBeLessThan(price);
  });

  it('keeps model A\'s compare chip last on mobile', () => {
    const html = renderToStaticMarkup(
      <FilterChips {...props({ comparisonModel: 'a', comparedCount: 2, variant: 'mobile' })} />,
    );
    const compare = html.indexOf('title="Open comparison"');
    const zones = html.indexOf('Zones');
    expect(compare).toBeGreaterThan(zones);
  });

  it('shows no compare chip under model B or off', () => {
    // aria-label and title appear in either model's chip, so their absence proves
    // no compare chip rendered at all, not just no model-C label.
    for (const model of ['b', 'off'] as const) {
      const html = renderToStaticMarkup(<FilterChips {...props({ comparisonModel: model, comparedCount: 2 })} />);
      expect(html).not.toContain('Compare (2)');
      expect(html).not.toContain('aria-label="Compare 2 listings"');
      expect(html).not.toContain('title="Open comparison"');
    }
  });
});
