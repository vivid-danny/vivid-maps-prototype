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

/** The class list of the banner inside it, which carries width and surface. */
function bannerClasses(markup: string): string {
  return [...markup.matchAll(/class="([^"]*)"/g)].map((m) => m[1]).find((c) => c.includes('bg-ink')) ?? '';
}

/** Exact class token, so `max-w-full` is not mistaken for `w-full`. */
function hasClass(classes: string, token: string): boolean {
  return classes.split(/\s+/).includes(token);
}

describe('SaveSnackbar', () => {
  /**
   * Model C can save from behind the expanded card's `z-[39]` scrim and from the
   * `z-[60]` full-screen detail. A toast under either is worse than none.
   */
  it('sits above the expanded-card scrim and the full-screen detail', () => {
    expect(statusClasses(render())).toContain('z-[70]');
  });

  /**
   * A banner is a surface, not a chip: at 8px it reads as short-lived rather than
   * as something to press.
   */
  it('uses an 8px radius, not a full round', () => {
    expect(bannerClasses(render())).toContain('rounded-lg');
    expect(render()).not.toContain('rounded-full');
  });

  /**
   * It dismisses itself inside `SNACKBAR_DISMISS_MS`, and asking the buyer to
   * clear something already leaving is a control that earns nothing.
   */
  it('carries no close button', () => {
    expect(render()).not.toContain('Dismiss');
  });

  it('still offers the action when there is one', () => {
    expect(render()).toContain('Compare');
    expect(render({ snackbar: { ...snackbar, actionLabel: null } })).not.toContain('Compare');
  });

  /**
   * The live region stays mounted with the banner animating inside it, so a screen
   * reader that misses a newly inserted `role="status"` still announces the save.
   */
  it('keeps the live region mounted with no snackbar raised', () => {
    const markup = render({ snackbar: null });
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain('Saved!');
  });
});

/**
 * Offset, stretch and entrance direction have to agree — a banner pinned to the
 * top that rises from below reads as leaving — so one prop carries all three
 * rather than three the caller could mismatch.
 */
/**
 * A save during the outgoing banner's exit leaves two in the DOM at once. They
 * have to occupy the same space, not share the row: as flex siblings they split
 * the width and the copy wraps mid-exit.
 */
describe('one line', () => {
  /**
   * The message names a section now, so it is as long as the longest section
   * label. It truncates rather than wrapping: a banner that grows to two lines
   * shifts the Compare button down mid-save, and `min-w-0` on the span is what
   * lets the ellipsis happen inside a flex row.
   */
  it('truncates the message rather than wrapping it', () => {
    const span = [...render().matchAll(/<span class="([^"]*)"/g)].map((m) => m[1])[0] ?? '';
    expect(hasClass(span, 'truncate')).toBe(true);
    expect(hasClass(span, 'min-w-0')).toBe(true);
  });
});

describe('stacking', () => {
  it('lays every banner into one grid cell rather than a row', () => {
    const region = statusClasses(render());
    expect(hasClass(region, 'grid')).toBe(true);
    expect(hasClass(region, 'flex')).toBe(false);
    expect(bannerClasses(render())).toContain('[grid-area:1/1]');
  });

  it('stacks the full-bleed banner in one cell too', () => {
    const markup = render({ placement: 'top-full-bleed' });
    expect(hasClass(statusClasses(markup), 'grid')).toBe(true);
    expect(bannerClasses(markup)).toContain('[grid-area:1/1]');
  });
});

describe('placement', () => {
  it('defaults to a centred pill at the bottom, as in model B', () => {
    const markup = render();
    expect(statusClasses(markup)).toContain('bottom-6');
    expect(statusClasses(markup)).toContain('justify-items-center');
    expect(hasClass(bannerClasses(markup), 'w-full')).toBe(false);
    expect(hasClass(bannerClasses(markup), 'max-w-full')).toBe(true);
  });

  it('lifts above the mobile sticky bar when the caller asks', () => {
    expect(statusClasses(render({ placement: 'bottom-center', lifted: true }))).toContain('bottom-24');
  });

  /** Model C: edge to edge, 8px clear of the top, left and right edges. */
  it('runs full-bleed at 8px under top-full-bleed', () => {
    const markup = render({ placement: 'top-full-bleed' });
    expect(statusClasses(markup)).toContain('top-2');
    expect(statusClasses(markup)).toContain('px-2');
    expect(statusClasses(markup)).not.toContain('px-4');
    expect(hasClass(bannerClasses(markup), 'w-full')).toBe(true);
  });
});
