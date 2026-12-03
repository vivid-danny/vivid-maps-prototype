import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DetailStickyBar } from './DetailStickyBar';

function props(overrides: Partial<React.ComponentProps<typeof DetailStickyBar>> = {}) {
  return {
    isSaved: false,
    isAtCapacity: false,
    onToggleSave: () => {},
    onCheckout: () => {},
    ...overrides,
  };
}

describe('DetailStickyBar', () => {
  it('reads "Save to compare" when the listing is not saved', () => {
    const html = renderToStaticMarkup(<DetailStickyBar {...props({ isSaved: false })} />);
    expect(html).toContain('Save to compare');
    expect(html).toContain('Checkout');
  });

  it('reads "Saved" once saved', () => {
    expect(renderToStaticMarkup(<DetailStickyBar {...props({ isSaved: true })} />)).toContain('Saved');
  });

  it('disables saving at capacity and says why', () => {
    const html = renderToStaticMarkup(
      <DetailStickyBar {...props({ isSaved: false, isAtCapacity: true })} />,
    );
    expect(html).toContain('disabled');
    expect(html).toContain('You can compare up to 5 listings');
  });

  it('never disables saving for a listing already in the set', () => {
    const html = renderToStaticMarkup(
      <DetailStickyBar {...props({ isSaved: true, isAtCapacity: true })} />,
    );
    expect(html).not.toContain('disabled');
  });

  it('leaves saving enabled when there is room', () => {
    expect(renderToStaticMarkup(<DetailStickyBar {...props()} />)).not.toContain('disabled');
  });
});
