import { describe, expect, it } from 'vitest';
import { FIRST_SAVE_MESSAGE, LATER_SAVE_MESSAGE, SNACKBAR_DISMISS_MS, buildSnackbar } from './useSaveSnackbar';

describe('buildSnackbar', () => {
  it('says nothing when the save count drops to zero', () => {
    expect(buildSnackbar(0)).toBeNull();
  });

  it('offers no action on the first save', () => {
    expect(buildSnackbar(1)).toMatchObject({ message: FIRST_SAVE_MESSAGE, actionLabel: null });
  });

  it('offers Compare from the second save on', () => {
    expect(buildSnackbar(2)).toMatchObject({ message: LATER_SAVE_MESSAGE, actionLabel: 'Compare' });
    expect(buildSnackbar(5)).toMatchObject({ message: LATER_SAVE_MESSAGE, actionLabel: 'Compare' });
  });

  it('ships the exact product copy and dismiss delay', () => {
    expect(FIRST_SAVE_MESSAGE).toBe('Saved! Pick another to compare side-by-side.');
    expect(LATER_SAVE_MESSAGE).toBe('Saved! Ready to compare whenever you are.');
    // Three seconds: long enough to read one short line, and the banner carries no
    // close button, so this timer is the only way out.
    expect(SNACKBAR_DISMISS_MS).toBe(3000);
  });
});
