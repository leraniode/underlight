export const limit = (x: number, from = 0, to = 1) => Math.min(to, Math.max(from, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far x is on the way from a to b, from 0 to 1. */
export const within = (x: number, a: number, b: number) => limit((x - a) / (b - a));
/** Slow at both ends. */
export const smooth = (x: number) => { const t = limit(x); return t * t * (3 - 2 * t); };
