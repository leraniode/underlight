import { gentle, LOOK, RIBBON } from '../brand/plain.ts';
import type { Leraniode } from '../brand/types.ts';
import { type Film, folds } from './film.ts';
import { mix, smooth, within } from './numbers.ts';
import type { Moving } from './strips.ts';

/** How many points a ribbon has. */
const N = 72;
/** The ring, on the marks' 96 grid, and the oval the ribbons circle on before it. */
const RING = 38, OVAL = [46, 25] as const, WIDE = 19;

/** Two ribbons circle each other and close into a ring: two tones, one thing. For Leraniode only. 0 is nothing, 1 is the ring. */
export function dance({ duet: { colours } }: Pick<Leraniode, 'duet'>): Film {
  const both = colours.map(() => folds()), look = { ...LOOK, ...RIBBON };
  return {
    draw(surface, { at, drift = 0, look: own, ...to }) {
      colours.forEach((colour, i) => both[i]!(surface, () => [ribbon(at, i)], String(at), { ...to, drift: drift + i * 0.4, look: { ...look, ...own }, colours: [colour, colour] }));
    },
  };
}

function ribbon(at: number, which: number): Moving {
  const close = gentle(within(at, 0.15, 1)), grown = smooth(within(at, 0, 0.35));
  const rx = mix(OVAL[0], RING, close), ry = mix(OVAL[1], RING, close);
  // where its middle is. It ends top left, and the other one across from it
  const middle = Math.PI * (1.28 + which) - (1 - close) * Math.PI * 2.1, span = Math.PI * mix(0.8, 1.06, smooth(within(at, 0.5, 1))) * grown;
  const x = new Float64Array(N + 1), y = new Float64Array(N + 1), edges = new Float64Array((N + 1) * 4);
  for (let i = 0; i <= N; i++) {
    const u = i / N, angle = middle + (u - 0.5) * span;
    x[i] = 48 + rx * Math.cos(angle);
    y[i] = 48 + ry * Math.sin(angle);
    // it's twisted while it circles, and lies flat in the ring
    const turned = Math.cos((1 - close) * (u * 4.4 + 1.2 + at * 3)), swell = 1 + 0.16 * Math.sin(u * 8 + 0.4);
    edges[i * 4 + 3] = WIDE * grown * Math.sin(Math.PI * u) ** 1.4 * swell * turned;
  }
  return { which, n: N, x, y, edges, ends: [0, 0], from: 0, over: 0 };
}
