import { describe, expect, it } from 'vitest';
import { SNACKBAR_DISMISS_MS, buildSnackbar, saveMessage } from './useSaveSnackbar';

describe('saveMessage', () => {
  /**
   * `sectionLabel` is the bare number on `Listing`; every other surface renders it
   * as "Section 348", so the banner says the same.
   */
  it('names the section that was saved', () => {
    expect(saveMessage('348')).toBe('Saved Section 348 for comparison!');
    expect(saveMessage('1000')).toBe('Saved Section 1000 for comparison!');
  });

  /** A zone-only or unlabelled listing still gets a sentence, not "Section  ". */
  it('falls back to the sectionless line when there is no label', () => {
    expect(saveMessage(null)).toBe('Saved for comparison!');
    expect(saveMessage('')).toBe('Saved for comparison!');
  });
});

describe('buildSnackbar', () => {
  it('says nothing when the save count drops to zero', () => {
    expect(buildSnackbar(0, '348')).toBeNull();
  });

  /**
   * One format and one action for every save, whatever the count. A banner that
   * changes its shape or drops its action between saves makes the buyer read it
   * again to find out which kind this one is.
   */
  it('says the same thing on every save', () => {
    for (const count of [1, 2, 5]) {
      expect(buildSnackbar(count, '348')).toMatchObject({
        message: 'Saved Section 348 for comparison!',
        actionLabel: 'Compare',
      });
    }
  });

  it('ships the dismiss delay', () => {
    // Three seconds: long enough to read one short line, and the banner carries no
    // close button, so this timer is the only way out.
    expect(SNACKBAR_DISMISS_MS).toBe(3000);
  });
});
