import { describe, expect, it } from 'vitest';
import { DRAG_DISTANCE, FLICK_VELOCITY, detentAfterMapSelection, resolveDetent } from './detents';

describe('resolveDetent', () => {
  it('stays put for a short, slow drag', () => {
    expect(resolveDetent('default', 10, 0)).toBe('default');
    expect(resolveDetent('default', -10, 0)).toBe('default');
  });

  it('moves one detent down for a drag past the distance threshold', () => {
    expect(resolveDetent('full', DRAG_DISTANCE, 0)).toBe('default');
    expect(resolveDetent('default', DRAG_DISTANCE, 0)).toBe('cards');
  });

  it('moves one detent up for an upward drag past the threshold', () => {
    expect(resolveDetent('cards', -DRAG_DISTANCE, 0)).toBe('default');
    expect(resolveDetent('default', -DRAG_DISTANCE, 0)).toBe('full');
  });

  it('lets a flick move a detent even when the drag was short', () => {
    expect(resolveDetent('default', 4, FLICK_VELOCITY)).toBe('cards');
    expect(resolveDetent('default', -4, -FLICK_VELOCITY)).toBe('full');
  });

  it('follows the flick when the flick and the drag disagree', () => {
    expect(resolveDetent('default', -DRAG_DISTANCE, FLICK_VELOCITY)).toBe('cards');
  });

  it('never moves more than one detent in a single gesture', () => {
    expect(resolveDetent('full', DRAG_DISTANCE * 10, FLICK_VELOCITY * 10)).toBe('default');
    expect(resolveDetent('cards', -DRAG_DISTANCE * 10, -FLICK_VELOCITY * 10)).toBe('default');
  });

  it('clamps at both ends', () => {
    expect(resolveDetent('full', -DRAG_DISTANCE, -FLICK_VELOCITY)).toBe('full');
    expect(resolveDetent('cards', DRAG_DISTANCE, FLICK_VELOCITY)).toBe('cards');
  });
});

describe('detentAfterMapSelection', () => {
  it('drops to the card rail from anywhere', () => {
    expect(detentAfterMapSelection('full')).toBe('cards');
    expect(detentAfterMapSelection('default')).toBe('cards');
    expect(detentAfterMapSelection('cards')).toBe('cards');
  });
});
