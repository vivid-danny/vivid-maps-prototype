import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SaveSnackbar } from './SaveSnackbar';
import type { SnackbarState } from './useSaveSnackbar';

const snackbar: SnackbarState = { message: 'Saved!', actionLabel: 'Compare', key: 1 };

function render(overrides: Partial<React.ComponentProps<typeof SaveSnackbar>> = {}) {
  return renderToStaticMarkup(
    <SaveSnackbar snackbar={snackbar} onAction={() => {}} {...overrides} />,
  );
}

/** The class list of the `role="status"` node, which carries position and layer. */
function statusClasses(markup: string): string {
  return /role="status"[^>]*class="([^"]*)"|class="([^"]*)"[^>]*role="status"/.exec(markup)?.slice(1).find(Boolean) ?? '';
}

describe('SaveSnackbar', () => {
  /**
   * Model C can save from behind the expanded card's `z-[39]` scrim and from the
   * `z-[60]` full-screen detail. A toast under either is worse than none.
   */
  it('sits above the expanded-card scrim and the full-screen detail', () => {
    expect(statusClasses(render())).toContain('z-[70]');
  });

  /** Position is the caller's: model C passes a top offset, model B a bottom one. */
  it('takes its position from the caller', () => {
    expect(statusClasses(render({ className: 'top-6' }))).toContain('top-6');
    expect(statusClasses(render())).toContain('bottom-6');
  });

  /**
   * A pill is a banner, not a chip: at 8px it reads as a short-lived surface
   * rather than as something to press.
   */
  it('uses an 8px radius, not a full round', () => {
    const markup = render();
    expect(markup).toContain('rounded-lg');
    expect(markup).not.toContain('rounded-full');
  });

  /**
   * The toast dismisses itself inside four seconds. A close button asks the
   * buyer to clear something that is already leaving, and it was the only
   * control on the pill besides the action.
   */
  it('carries no close button', () => {
    expect(render()).not.toContain('Dismiss');
  });

  it('still offers the action when there is one', () => {
    expect(render()).toContain('Compare');
    expect(render({ snackbar: { ...snackbar, actionLabel: null } })).not.toContain('Compare');
  });

  /**
   * The live region stays mounted with the pill animating inside it, so a screen
   * reader that misses a newly inserted `role="status"` still announces the save.
   */
  it('keeps the live region mounted with no snackbar raised', () => {
    const markup = render({ snackbar: null });
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain('Saved!');
  });
});
