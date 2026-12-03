import { describe, expect, it } from 'vitest';
import { PATH_BY_COMPARISON_MODEL, resolveRoute } from './routes';

describe('resolveRoute', () => {
  it('lands / on model A', () => {
    expect(resolveRoute('/', '')).toEqual({ prototype: 'seatMap', comparisonModel: 'a' });
  });

  it.each([
    ['/model-a', 'a'],
    ['/model-b', 'b'],
    ['/model-c', 'c'],
    ['/model-d', 'd'],
    ['/off', 'off'],
  ] as const)('maps %s to comparison model %s', (pathname, model) => {
    expect(resolveRoute(pathname, '')).toEqual({ prototype: 'seatMap', comparisonModel: model });
  });

  it('ignores a trailing slash', () => {
    expect(resolveRoute('/model-b/', '').comparisonModel).toBe('b');
  });

  it('routes /zones to the zone prototype', () => {
    expect(resolveRoute('/zones', '').prototype).toBe('zones');
  });

  it('keeps the ?prototype=zones alias working from any path', () => {
    expect(resolveRoute('/model-b', '?prototype=zones').prototype).toBe('zones');
  });

  it('falls through to model A for anything unrecognized', () => {
    expect(resolveRoute('/nope', '')).toEqual({ prototype: 'seatMap', comparisonModel: 'a' });
  });

  it('leaves unrelated query params alone', () => {
    expect(resolveRoute('/model-b', '?theme=zone&initialDisplay=rows').comparisonModel).toBe('b');
  });

  it('round-trips every model through its own path', () => {
    for (const [model, path] of Object.entries(PATH_BY_COMPARISON_MODEL)) {
      expect(resolveRoute(path, '').comparisonModel).toBe(model);
    }
  });
});
