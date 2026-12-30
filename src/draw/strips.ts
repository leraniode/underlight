/**
 * The shape of the film, without any drawing. A strip is a line with two edges. Between two shapes only its direction,
 * its length and its edges change, so it bends, and nothing is swapped on the way.
 * Everything is on the marks' own 96 grid.
 */
import { gentle, LOOK } from '../brand/plain.ts';
import type { Shaped, Strip } from '../brand/types.ts';
import { limit, mix, smooth, within } from './numbers.ts';
import { move, wayOf } from './ways.ts';

/** One strip at one moment. It is made new every time, so it may be changed. */
export interface Moving {
  /** Which strip of the product it is. */
  which: number;
  /** One less than how many points it has. */
  n: number;
  x: Float64Array;
  y: Float64Array;
  /** Both edges, measured from the line: along and across, then along and across. Four numbers a point. */
  edges: Float64Array;
  /** How round each end is. */
  ends: [number, number];
  /** How far along the strip its first point is, when only a part of it is drawn. */
  from: number;
  /** How far it runs over its own start, when it closes on itself. */
  over: number;
}

/** A strip as directions and a length, which is what can bend. */
interface Shape {
  n: number;
  turns: Float64Array;
  edges: Float64Array;
  /** The same edges, evened out. A strip wears these on its way, so a corner in one shape never frays while it opens. */
  soft: Float64Array;
  length: number;
  ends: [number, number];
  middle: [number, number];
}

function shape({ p, c, k }: Strip): Shape {
  const n = p.length - 1, turns = new Float64Array(n), edges = new Float64Array((n + 1) * 4);
  let length = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = p[i] as [number, number], [x1, y1] = p[i + 1] as [number, number];
    length += Math.hypot(x1 - x0, y1 - y0);
    let turn = Math.atan2(y1 - y0, x1 - x0);
    if (i) turn -= Math.round((turn - turns[i - 1]!) / (2 * Math.PI)) * 2 * Math.PI;
    turns[i] = turn;
  }
  p.forEach((point, i) => {
    const [, , a = 0, b = 0] = point;
    edges.set(k === 'free' ? point.slice(2) : k === 'edges' ? [0, a, 0, b] : [0, -a / 2, 0, a / 2], i * 4);
  });
  const soft = new Float64Array(edges.length), reach = Math.max(3, Math.round(n * 0.07));
  for (let j = 0; j < 4; j++) for (let i = 0; i <= n; i++) {
    const r = Math.min(reach, i, n - i);
    let sum = 0, weight = 0;
    for (let d = -r; d <= r; d++) {
      const g = 1 + Math.cos(Math.PI * d / (r + 1));
      sum += g * edges[(i + d) * 4 + j]!;
      weight += g;
    }
    soft[i * 4 + j] = sum / weight;
  }
  const mean = (axis: 0 | 1) => p.reduce((s, point) => s + point[axis]!, 0) / (n + 1);
  return { n, turns, edges, soft, length, ends: c, middle: [mean(0), mean(1)] };
}

/** Two shapes of one strip, turned so that getting from one to the other takes the least bending. */
function pair(from: Strip, to: Strip): [Shape, Shape] {
  const a = shape(from), b = shape(to);
  // a dot has no direction of its own
  if (a.length < 0.5 && b.length >= 0.5) a.turns = b.turns;
  else if (b.length < 0.5) b.turns = a.turns;
  else {
    const apart = a.turns.reduce((sum, turn, i) => sum + turn - b.turns[i]!, 0) / a.n;
    const whole = Math.round(apart / (2 * Math.PI)) * 2 * Math.PI;
    if (whole) b.turns = b.turns.map(turn => turn + whole);
  }
  return [a, b];
}

/** A strip t of the way between two shapes. */
function between([a, b]: [Shape, Shape], t: number, sway: number): Pick<Moving, 'n' | 'x' | 'y' | 'edges' | 'ends'> {
  const { n } = a, length = mix(a.length, b.length, t), swing = sway * Math.sin(Math.PI * t);
  const x = new Float64Array(n + 1), y = new Float64Array(n + 1), edges = new Float64Array((n + 1) * 4);
  let sumX = 0, sumY = 0;
  for (let i = 0; i < n; i++) {
    const turn = mix(a.turns[i]!, b.turns[i]!, t) + swing * Math.sin(i / n * 7);
    sumX += x[i + 1] = x[i]! + Math.cos(turn) * length / n;
    sumY += y[i + 1] = y[i]! + Math.sin(turn) * length / n;
  }
  const dx = mix(a.middle[0], b.middle[0], t) - sumX / (n + 1), dy = mix(a.middle[1], b.middle[1], t) - sumY / (n + 1);
  for (let i = 0; i <= n; i++) { x[i]! += dx; y[i]! += dy; }

  const left = smooth(t / 0.16), right = smooth((1 - t) / 0.16);
  for (let i = 0; i < edges.length; i++)
    edges[i] = mix(mix(a.edges[i]!, a.soft[i]!, left), mix(b.edges[i]!, b.soft[i]!, right), t);

  // on its way an end is round, unless the strip is too wide there for a round end to look right
  const end = (j: 0 | 1) => {
    const o = j * n * 4, half = Math.hypot(edges[o + 2]! - edges[o]!, edges[o + 3]! - edges[o + 1]!) / 2;
    const own = mix(a.ends[j], b.ends[j], t), wide = within(half, 10, 15);
    return mix(mix(own, 1, left * right), own * (1 - within(half, 17, 25)), wide);
  };
  return { n, x, y, edges, ends: [end(0), end(1)] };
}

/** All strips of a drawing at one moment, in the order they are drawn. */
export type Strips = (at: number) => Moving[];

/** The sign turning into the mark. */
export function becoming(product: Shaped, sway = LOOK.bend): Strips {
  const { states, order, over = 0 } = product.strips, { when, into } = product.film;
  const steps = Math.max(1, states.length - 1);
  const strips = states[0]!.map((_, i) => ({
    i, when: when[i]!, shapes: Array.from({ length: steps }, (_, j) => pair(states[j]![i]!, (states[j + 1] ?? states[j]!)[i]!)),
  }));
  const drawn = order ? order.map(i => strips[i]!) : strips;

  return at => {
    const ways: number[] = [];
    const now = drawn.map(({ i, when: [from, to], shapes }): Moving => {
      // through one more shape on the way, each part starts and ends slowly
      const w = within(at, from, to), along = steps > 1 ? w * steps : gentle(w);
      const step = Math.min(steps - 1, Math.floor(along)), t = steps > 1 ? gentle(along - step) : along;
      const done = along >= steps ? 1 : t;
      ways.push(done);
      return { which: i, ...between(shapes[step]!, t, sway), from: 0, over: i ? 0 : within(done, 0.9, 1) * over * 0.92 };
    });
    drawn.forEach(({ i, shapes }, j) => {
      const taken = into?.[i];
      if (!taken) return;
      // a dot that another strip takes in goes to its place on that strip
      const host = now[drawn.findIndex(strip => strip.i === taken[0])]!, place = Math.round(taken[1] * host.n);
      const [x, y] = shapes[0]![0].middle, dot = now[j]!, t = ways[j]!;
      move(dot, mix(x, host.x[place]!, t) - dot.x[dot.n >> 1]!, mix(y, host.y[place]!, t) - dot.y[dot.n >> 1]!);
    });
    return now;
  };
}

/** The sign being made where it stands, from nothing. */
export function making(product: Shaped): Strips {
  const way = wayOf(product), sign = product.strips.states[0]!, order = product.strips.order ?? sign.map((_, i) => i);
  const first = way.before?.(sign), shapes = sign.map((strip, i) => pair(first?.[i] ?? strip, strip));
  return at => order.map(i => {
    const bent = way.bend ? gentle(within(at, ...way.bend)) : 1;
    const strip: Moving = { which: i, ...between(shapes[i]!, bent, 0), from: 0, over: 0 };
    if (at < 1) way.act(strip, limit(at));
    return strip;
  });
}

/** Left edge x and y, right edge x and y, and how far along the strip it is. */
export type Row = [number, number, number, number, number];

const CAP = 10;

/** A strip as rows from edge to edge, with its round ends. `finer` puts more rows between two points. `always` gives a flat end its rows too, so there are as many at every moment. */
export function rows(strip: Moving, finer: number, always = false): { rows: Row[]; length: number } {
  const { n, x, y, edges, ends } = strip, out: Row[] = [];
  const direction = (i: number): [number, number] | null => {
    const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, d = Math.hypot(dx, dy);
    return d < 1e-6 ? null : [dx / d, dy / d];
  };
  const frames: { at: [number, number]; toward: [number, number]; edge: [number, number, number, number] }[] = [];
  let toward = direction(Math.min(2, n)) ?? [1, 0];
  for (let i = 0; i <= n; i++) {
    toward = direction(i) ?? toward;
    const [tx, ty] = toward, [a = 0, b = 0, c = 0, d = 0] = edges.subarray(i * 4, i * 4 + 4), px = x[i]!, py = y[i]!;
    frames.push({ at: [px, py], toward, edge: [px + tx * a - ty * b, py + ty * a + tx * b, px + tx * c - ty * d, py + ty * c + tx * d] });
  }

  let run = strip.from;
  const cap = (i: number, sign: 1 | -1, round: number) => {
    const { at: [cx, cy], toward: [tx, ty], edge: [lx, ly, rx, ry] } = frames[i]!, half = Math.hypot(rx - lx, ry - ly) / 2;
    if (!always && (round < 0.01 || half < 0.01)) return;
    for (let step = 1; step <= CAP; step++) {
      const g = (sign < 0 ? CAP + 1 - step : step) / CAP * Math.PI / 2;
      const out_ = Math.sin(g) * half * round * sign, c = Math.max(Math.cos(g), 0.0001);
      out.push([cx + (lx - cx) * c + tx * out_, cy + (ly - cy) * c + ty * out_, cx + (rx - cx) * c + tx * out_, cy + (ry - cy) * c + ty * out_, run + out_]);
    }
  };
  // a smooth curve through four rows, for the rows in between
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

  cap(0, -1, ends[0]);
  for (let i = 0; i <= n; i++) {
    const here = frames[i]!;
    if (i) run += Math.hypot(here.at[0] - frames[i - 1]!.at[0], here.at[1] - frames[i - 1]!.at[1]);
    out.push([...here.edge, run]);
    if (i === n) break;
    const before = frames[Math.max(0, i - 1)]!, next = frames[i + 1]!, after = frames[Math.min(n, i + 2)]!;
    const gap = Math.hypot(next.at[0] - here.at[0], next.at[1] - here.at[1]);
    for (let h = 1; h < finer; h++) {
      const t = h / finer, g = (j: 0 | 1 | 2 | 3) => curve(before.edge[j], here.edge[j], next.edge[j], after.edge[j], t);
      out.push([g(0), g(1), g(2), g(3), run + t * gap]);
    }
  }
  cap(n, 1, ends[1]);
  return { rows: out, length: run };
}

/** How wide a strip is where it's widest. */
export function widest({ n, edges }: Moving): number {
  let most = 0;
  for (let o = 0; o <= n * 4; o += 4) most = Math.max(most, Math.hypot(edges[o + 2]! - edges[o]!, edges[o + 3]! - edges[o + 1]!));
  return most;
}
