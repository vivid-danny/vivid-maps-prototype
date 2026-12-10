import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SaveSnackbar } from './SaveSnackbar';
import type { SnackbarState } from './useSaveSnackbar';

const snackbar: SnackbarState = { message: 'Saved!', actionLabel: 'Compare', key: 1 };

function render(overrides: Partial<React.ComponentProps<typeof SaveSnackbar>> = {}) {
  return renderToStaticMarkup(
    <SaveSnackbar snackbar={snackbar} onAction={() => {}} onDismiss={() => {}} {...overrides} />,
  );
}

describe('SaveSnackbar', () => {
  /** Model B's pill sits at the bottom and rises into place; that stays the default. */
  it('rises from below by default, matching model B', () => {
    const markup = render();
    expect(markup).toContain('save-snackbar ');
    expect(markup).not.toContain('save-snackbar--top');
  });

  /**
   * A pill placed at the top that rises from below reads as leaving rather than
   * arriving, so entrance direction is a separate decision from position.
   */
  it('descends from above when entering at the top', () => {
    expect(render({ enterFrom: 'top' })).toContain('save-snackbar--top');
  });

  /**
   * Model C can save from behind the expanded card's `z-[39]` scrim and from the
   * `z-[60]` full-screen detail. A toast under either is worse than none.
   */
  it('sits above the expanded-card scrim and the full-screen detail', () => {
    expect(render()).toContain('z-[70]');
  });

  /** Position is the caller's: model C passes a top offset, model B a bottom one. */
  it('takes its position from the caller', () => {
    expect(render({ className: 'top-6' })).toContain('top-6');
  });

  it('renders nothing with no snackbar raised', () => {
    expect(render({ snackbar: null })).toBe('');
  });
});
