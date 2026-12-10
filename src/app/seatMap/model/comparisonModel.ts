/**
 * Which comparison prototype is live. Addressed by URL path, never stored —
 * see `src/app/routes.ts`.
 *
 * `a` is the tray flow, `b` the spec table, `c` the carousel plus compare table,
 * and `off` renders no comparison affordances at all.
 */
export type ComparisonModel = 'a' | 'b' | 'c' | 'off';
