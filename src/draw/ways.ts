/**
 * How each sign is made. It is always made where it stands, and nothing flies in from outside.
 * What a way does is what the sign is: a slash is struck, a pipe stands up, a prompt blinks.
 * A product picks one by name, in `film.way` of its product.json.
 */
import { gentle, quick } from '../brand/plain.ts';
import type { Product, Strip } from '../brand/types.ts';
import { limit, within } from './numbers.ts';
import type { Moving } from './strips.ts';

interface Way {
  /** Other shapes the strips have first. */
  before?: (sign: Strip[]) => (Strip | undefined)[];
  /** The part of the way in which those turn into the sign. */
  bend?: [number, number];
  /** What a strip does on the way. `at` goes from 0, nothing yet, to 1, the sign. */
  act: (strip: Moving, at: number) => void;
}

export const move = (s: Moving, dx: number, dy: number) => { for (let i = 0; i <= s.n; i++) { s.x[i]! += dx; s.y[i]! += dy; } };
const thin = (s: Moving, by: number) => { for (let i = 0; i < s.edges.length; i++) s.edges[i]! *= by; };
const squash = (s: Moving, by: number, cy: number) => { for (let i = 0; i <= s.n; i++) s.y[i] = cy + (s.y[i]! - cy) * by; };
const spin = (s: Moving, angle: number, cx: number, cy: number) => {
  const c = Math.cos(angle), d = Math.sin(angle);
  for (let i = 0; i <= s.n; i++) {
    const x = s.x[i]! - cx, y = s.y[i]! - cy;
    s.x[i] = cx + x * c - y * d;
    s.y[i] = cy + x * d + y * c;
  }
};

/** Only the part from a to b along it, both from 0 to 1. A cut end is round, and a very short piece is thinner. */
function part(s: Moving, a: number, b: number): void {
  if (a <= 0 && b >= 1) return;
  if (b - a < 0.002) return thin(s, 0);
  const { n } = s, x = s.x.slice(), y = s.y.slice(), edges = s.edges.slice();
  let length = 0;
  for (let i = 1; i <= n; i++) length += Math.hypot(x[i]! - x[i - 1]!, y[i]! - y[i - 1]!);
  const read = (from: Float64Array, u: number, each: number, o: number) => {
    const i = Math.min(n - 1, Math.floor(u)), f = u - i;
    return from[i * each + o]! * (1 - f) + from[(i + 1) * each + o]! * f;
  };
  for (let i = 0; i <= n; i++) {
    const u = (a + (b - a) * i / n) * n;
    s.x[i] = read(x, u, 1, 0);
    s.y[i] = read(y, u, 1, 0);
    for (let j = 0; j < 4; j++) s.edges[i * 4 + j] = read(edges, u, 4, j);
  }
  // so a line starts as a point and ends as one
  const o = Math.round((a + b) / 2 * n) * 4, width = Math.hypot(edges[o + 2]! - edges[o]!, edges[o + 3]! - edges[o + 1]!);
  const enough = limit((b - a) * length / Math.max(1e-6, width * 0.9));
  if (enough < 1) thin(s, 0.25 + 0.75 * enough);
  if (a > 0) s.ends[0] = 1;
  if (b < 1) s.ends[1] = 1;
  s.from += a * length;
}

const line = (x0: number, y0: number, x1: number, y1: number, width: number, points: number): Strip => ({
  c: [1, 1],
  p: Array.from({ length: points }, (_, i) => [x0 + (x1 - x0) * i / (points - 1), y0 + (y1 - y0) * i / (points - 1), width]),
});

/** From its middle to both ends. */
const outward = (s: Moving, done: number) => part(s, 0.5 - done / 2, 0.5 + done / 2);

const drawn: Way = { act: (s, at) => part(s, 0, gentle(at)) };

const WAYS: Record<string, Way> = {
  /** One upright line, drawn from its middle, that opens like a book. */
  book: {
    before: ([a]) => [line(48, 82.5, 48, 13.5, 8.8, a!.p.length), line(48, 13.5, 48, 82.5, 8.8, a!.p.length)],
    bend: [0.36, 1],
    act: (s, at) => { if (s.which < 2) outward(s, gentle(within(at, 0, 0.42))); },
  },
  /** A line lying on the ground stands up on its end. */
  stand: {
    act: (s, at) => {
      if (s.which) return;
      const lying = 1 - gentle(within(at, 0.30, 1));
      spin(s, lying * Math.PI / 2, 48, 86);
      move(s, lying * -38, 0);
      part(s, 1 - gentle(within(at, 0, 0.42)), 1);
    },
  },
  /** A point that wells up from nothing. */
  well: { act: (s, at) => thin(s, gentle(within(at, 0, 0.8))) },
  /** Typed: colon, slash, slash. */
  type: {
    act: (s, at) => {
      if (s.which === 2) thin(s, quick(within(at, 0, 0.22)));
      else if (s.which === 3) thin(s, quick(within(at, 0.10, 0.32)));
      else part(s, 0, gentle(s.which ? within(at, 0.56, 1) : within(at, 0.28, 0.72)));
    },
  },
  /** One round stroke, from the inside out. */
  unwind: {
    act: (s, at) => {
      if (s.which) part(s, 0, gentle(within(at, 0, 0.5)));
      else part(s, 1 - gentle(within(at, 0.30, 1)), 1);
    },
  },
  /** A line grows out of the ground and curls over. The point lands last. */
  grow: {
    before: ([a]) => [line(48.2, -34, 48.2, 64, 11, a!.p.length)],
    bend: [0.14, 0.92],
    act: (s, at) => {
      if (s.which) thin(s, quick(within(at, 0.72, 1)));
      else part(s, 1 - gentle(within(at, 0, 0.8)), 1);
    },
  },
  /** Two lines run past each other, one from each end. */
  pass: drawn,
  /** Four strokes, each starting where the last one is going. */
  frame: { act: (s, at) => { if (s.which < 4) part(s, 0, gentle(within(at, s.which * 0.18, s.which * 0.18 + 0.46))); } },
  /** A prompt opens, and its line blinks. */
  prompt: {
    act: (s, at) => {
      if (s.which) { if (!(at > 0.46 && at < 0.62 || at >= 0.78)) thin(s, 0); return; }
      squash(s, gentle(within(at, 0, 0.5)), 48.5);
      outward(s, gentle(within(at, 0, 0.4)));
    },
  },
};

export function wayOf({ name, film: { way } }: Product): Way {
  if (way === undefined) return drawn;
  const found = Object.hasOwn(WAYS, way) ? WAYS[way] : undefined;
  if (!found) throw new Error(`${name} is made by "${way}", and there is no way called that. There are: ${Object.keys(WAYS).join(', ')}`);
  return found;
}
