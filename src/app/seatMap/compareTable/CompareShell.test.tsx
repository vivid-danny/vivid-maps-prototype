import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CompareShell } from './CompareShell';

function props(overrides: Partial<React.ComponentProps<typeof CompareShell>> = {}) {
  return {
    isOpen: true,
    layoutMode: 'desktop' as const,
    savedCount: 2,
    onClearAll: () => {},
    onClose: () => {},
    children: <div>table goes here</div>,
    ...overrides,
  };
}

describe('CompareShell', () => {
  it('renders nothing while closed', () => {
    expect(renderToStaticMarkup(<CompareShell {...props({ isOpen: false })} />)).toBe('');
  });

  it('is a centered modal on desktop', () => {
    const html = renderToStaticMarkup(<CompareShell {...props({ layoutMode: 'desktop' })} />);
    expect(html).toContain('compare-panel--');
    expect(html).not.toContain('compare-sheet--');
  });

  it('is a bottom sheet on mobile', () => {
    const html = renderToStaticMarkup(<CompareShell {...props({ layoutMode: 'mobile' })} />);
    expect(html).toContain('compare-sheet--');
    expect(html).not.toContain('compare-panel--');
  });

  it('titles itself with the saved count and offers Clear all', () => {
    const html = renderToStaticMarkup(<CompareShell {...props({ savedCount: 3 })} />);
    expect(html).toContain('Compare (3)');
    expect(html).toContain('Clear all');
  });

  it('renders its children inside the surface', () => {
    expect(renderToStaticMarkup(<CompareShell {...props()} />)).toContain('table goes here');
  });
});
