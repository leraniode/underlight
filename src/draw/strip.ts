import type { Duet } from '../brand/types.ts';
import { LOOK } from '../brand/plain.ts';
import { type Film, folds } from './film.ts';
import type { Moving } from './strips.ts';

/** How many points it has, where it lies on the 96 grid, and half its width. */
const N = 96, FROM = 4, LONG = 88, HALF = 6;

/** One straight strip of film in a duet. 0 is nothing, 1 is all of it. */
export function strip({ colours }: Duet): Film {
  const ribbon = folds();
  return {
    draw(surface, { drift = 0, look, ...to }) {
      ribbon(surface, () => [lying(to.at)], String(to.at), { ...to, drift, look: { ...LOOK, ...look }, colours });
    },
  };
}

function lying(at: number): Moving {
  const x = new Float64Array(N + 1), y = new Float64Array(N + 1).fill(48), edges = new Float64Array((N + 1) * 4);
  for (let i = 0; i <= N; i++) {
    x[i] = FROM + LONG * at * i / N;
    edges[i * 4 + 1] = HALF * Math.min(1, at * 8);
    edges[i * 4 + 3] = -edges[i * 4 + 1]!;
  }
  return { which: 0, n: N, x, y, edges, ends: [0, 0], from: 0, over: 0 };
}
