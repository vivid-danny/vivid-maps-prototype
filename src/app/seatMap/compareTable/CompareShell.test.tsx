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
    expect(html).toContain('compare-modal--');
    expect(html).not.toContain('compare-panel--');
    expect(html).not.toContain('compare-sheet--');
  });

  it('is a bottom sheet on mobile', () => {
    const html = renderToStaticMarkup(<CompareShell {...props({ layoutMode: 'mobile' })} />);
    expect(html).toContain('compare-sheet--');
    expect(html).not.toContain('compare-panel--');
    expect(html).not.toContain('compare-modal--');
  });

  it('is a labelled modal dialog with one close control', () => {
    const html = renderToStaticMarkup(<CompareShell {...props()} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toContain(`id="${labelledBy}"`);
    expect(html.match(/aria-label="Close comparison"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-hidden="true" tabindex="-1"/);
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
