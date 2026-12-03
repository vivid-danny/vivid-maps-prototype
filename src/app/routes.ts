import type { ComparisonModel } from './seatMap/decisionTree/types';

/**
 * The path is the single source of truth for which comparison prototype is live.
 *
 * It deliberately does not go through `SeatMapConfig` or localStorage: a stored
 * config that disagreed with the URL is exactly the bug `?theme=` already has,
 * and a shared `/model-b` link that lands on model A wastes a review session.
 *
 * Adding a variant is one more entry in `ROUTES` and one more member of
 * `ComparisonModel` — no abstraction here is waiting for it.
 */
export type Prototype = 'seatMap' | 'zones';

export interface Route {
  prototype: Prototype;
  comparisonModel: ComparisonModel;
}

const SEAT_MAP_A: Route = { prototype: 'seatMap', comparisonModel: 'a' };

const ROUTES: Record<string, Route> = {
  '/': SEAT_MAP_A,
  '/model-a': SEAT_MAP_A,
  '/model-b': { prototype: 'seatMap', comparisonModel: 'b' },
  '/model-c': { prototype: 'seatMap', comparisonModel: 'c' },
  '/model-d': { prototype: 'seatMap', comparisonModel: 'd' },
  '/off': { prototype: 'seatMap', comparisonModel: 'off' },
  '/zones': { prototype: 'zones', comparisonModel: 'off' },
};

/** Where the prototype-panel toggle sends each model. */
export const PATH_BY_COMPARISON_MODEL: Record<ComparisonModel, string> = {
  a: '/model-a',
  b: '/model-b',
  c: '/model-c',
  d: '/model-d',
  off: '/off',
};

function normalize(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function resolveRoute(pathname: string, search: string): Route {
  // `?prototype=zones` predates the paths — existing links keep working.
  if (new URLSearchParams(search).get('prototype') === 'zones') {
    return ROUTES['/zones']!;
  }
  // Anything unrecognized falls through to model A, same as `/`.
  return ROUTES[normalize(pathname)] ?? SEAT_MAP_A;
}

export function resolveCurrentRoute(): Route {
  if (typeof window === 'undefined') return SEAT_MAP_A;
  const { pathname, search } = window.location;
  return resolveRoute(pathname, search);
}
