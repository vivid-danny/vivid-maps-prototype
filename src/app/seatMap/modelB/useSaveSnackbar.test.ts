import { describe, expect, it } from 'vitest';
import { SAVE_MESSAGE, SNACKBAR_DISMISS_MS, buildSnackbar } from './useSaveSnackbar';

describe('buildSnackbar', () => {
  it('says nothing when the save count drops to zero', () => {
    expect(buildSnackbar(0)).toBeNull();
  });

  /**
   * One message and one action for every save, whatever the count. A banner that
   * changes its copy or drops its action between saves makes the buyer read it
   * again to find out which kind this one is.
   */
  it('says the same thing on every save', () => {
    for (const count of [1, 2, 5]) {
      expect(buildSnackbar(count)).toMatchObject({ message: SAVE_MESSAGE, actionLabel: 'Compare' });
    }
  });

  it('ships the exact product copy and dismiss delay', () => {
    expect(SAVE_MESSAGE).toBe('Saved! Pick another to compare side-by-side.');
    // Three seconds: long enough to read one short line, and the banner carries no
    // close button, so this timer is the only way out.
    expect(SNACKBAR_DISMISS_MS).toBe(3000);
  });
});
