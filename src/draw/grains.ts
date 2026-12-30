import type { Duet } from '../brand/types.ts';
import { limit, mix, smooth } from './numbers.ts';
import { rgb, type Surface } from './surface.ts';

/** Words, or any other shape, on a stage. */
export interface Words {
  /** Fills the shape. The colour is already set. */
  paint(surface: Surface): void;
  /** Where the duet starts and ends, from left to right. */
  left: number;
  right: number;
  duet: Duet;
}

export interface GrainsAt {
  /** 0 is the first words, 1 is the next ones. */
  at: number;
  /** Where the stage goes, and how wide it is. */
  x: number;
  y: number;
  width: number;
}

export interface Grains { draw(surface: Surface, to: GrainsAt): void }

interface Options {
  /** The size of the stage the words are painted on. */
  width: number;
  height: number;
  /** About how many grains. */
  count?: number;
  /** How far they stray on the way. */
  stir?: number;
}

/** One grain: where it starts and lands, how far along the duet both are, and two numbers of its own. */
type Grain = [x0: number, y0: number, x1: number, y1: number, from: number, to: number, u: number, v: number];

/** The part of the way in which grains keep leaving, and how many colours a duet is mixed into. */
const SPREAD = 0.34, COLOURS = 20;

/** Words that come apart into fine grains, drift like cloth, and settle as other words. */
export function grains(first: Words, next: Words, { width, height, count = 8000, stir = 0.5 }: Options): Grains {
  const from = sift(first, width, height, count), to = sift(next, width, height, count);
  const all = pair(from.points, to.points, along(first), along(next)), solid = fronts(all), unit = width / 1600;

  /** The words as they are, from `a` to `b` along their duet. */
  const whole = (surface: Surface, words: Words, a = -Infinity, b = Infinity) => {
    const span = words.right - words.left;
    surface.save();
    if (a > -Infinity || b < Infinity) {
      const start = a > 0 ? words.left + a * span : 0, end = b < 1 ? words.left + b * span : width;
      surface.beginPath();
      surface.rect(start, 0, Math.max(0, end - start), height);
      surface.clip();
    }
    const ink = surface.createLinearGradient(words.left, 0, words.right, 0);
    words.duet.colours.forEach((colour, i) => ink.addColorStop(i, colour.hex));
    surface.fillStyle = ink;
    words.paint(surface);
    surface.restore();
  };

  return {
    draw(surface, { at, x, y, width: wide }) {
      surface.save();
      surface.translate(x, y);
      surface.scale(wide / width, wide / width);
      if (at <= 0) whole(surface, first);
      else if (at >= 1) whole(surface, next);
      else {
        // the words stand until their grains leave, and the next ones stand as soon as theirs have landed
        const left = solid.left(at), come = solid.come(at);
        if (left < 1) whole(surface, first, left);
        if (come > 0) whole(surface, next, -Infinity, come);
        loose(surface, at, left, come);
      }
      surface.restore();
    },
  };

  function loose(surface: Surface, at: number, left: number, come: number): void {
    const paths = Array.from({ length: COLOURS }, () => new Path2D());
    for (const [x0, y0, x1, y1, c0, c1, u, v] of all) {
      const t = limit((at - lead(c0, u) * SPREAD) / (1 - SPREAD));
      if (t <= 0 && c0 > left || t >= 1 && c1 < come) continue;
      const e = 0.6 * smooth(t) + 0.4 * (1 - (1 - t) ** 3), air = Math.sin(Math.PI * t ** 0.8) ** 1.15 * stir;
      let px = mix(x0, x1, e), py = mix(y0, y1, e);
      if (air > 0.001) {
        // neighbours move together, so they fold like cloth instead of scattering
        const s = x0 / unit * 0.0075 + t * 2.4, w = y0 / unit * 0.0105 - t * 1.7;
        px += unit * air * (70 * Math.sin(w * 1.3 + s * 0.6) + 34 * Math.sin(w * 2.7 - s) + (v - 0.5) * 26);
        py += unit * air * (120 * Math.sin(s * 1.25 + w * 0.4) + 48 * Math.sin(s * 2.6 + w * 1.4) - 24 + (u - 0.5) * 30);
      }
      const size = (mix(from.step, to.step, e) + unit * (1.1 * (1 - Math.min(1, air * 4)) + 0.5)) * (1 - 0.42 * Math.min(1, air));
      paths[Math.min(COLOURS - 1, Math.floor(mix(c0, c1, e) * COLOURS))]!.rect(px - size / 2, py - size / 2, size, size);
    }
    const [a0, b0] = first.duet.colours, [a1, b1] = next.duet.colours, turned = smooth(at);
    paths.forEach((path, i) => {
      const h = i / (COLOURS - 1), [r, g, b] = [0, 1, 2].map(k =>
        Math.round(255 * mix(mix(rgb(a0.hex)[k]!, rgb(b0.hex)[k]!, h), mix(rgb(a1.hex)[k]!, rgb(b1.hex)[k]!, h), turned)));
      surface.fillStyle = `rgb(${r} ${g} ${b})`;
      surface.fill(path);
    });
  }
}

/** The first colour's end leaves first. */
const lead = (along: number, u: number) => along * 0.78 + u * 0.22;

const along = ({ left, right }: Words) => (x: number) => limit((x - left) / (right - left));

/** Points all over a shape on an even grid, so that side by side they look solid. */
function sift(words: Words, width: number, height: number, count: number): { points: [number, number][]; step: number } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const surface = canvas.getContext('2d', { willReadFrequently: true })!;
  words.paint(surface);
  const { data } = surface.getImageData(0, 0, canvas.width, canvas.height), there = (x: number, y: number) => data[(Math.floor(y) * canvas.width + Math.floor(x)) * 4 + 3]! > 127;
  let area = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]! > 127) area++;
  if (!area) throw new Error('There is nothing to make grains of');
  const step = Math.sqrt(area / count), points: [number, number][] = [];
  for (let y = step / 2; y < height; y += step) for (let x = step / 2; x < width; x += step) if (there(x, y)) points.push([x, y]);
  return { points, step };
}

/** Numbers that look random and are the same every time. */
function numbers(seed: number): () => number {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Gives every grain a place in both words, by colour: what is at the start of the duet stays there. */
function pair(from: [number, number][], to: [number, number][], first: (x: number) => number, next: (x: number) => number): Grain[] {
  const random = numbers(7), count = Math.max(from.length, to.length);
  const ranked = (points: [number, number][], along: (x: number) => number) => {
    const order = points.map(point => ({ point, by: along(point[0]) + (random() - 0.5) * 0.16 })).sort((a, b) => a.by - b.by);
    return (i: number) => order[Math.min(order.length - 1, Math.floor(i / count * order.length))]!.point;
  };
  const a = ranked(from, first), b = ranked(to, next);
  return Array.from({ length: count }, (_, i): Grain => {
    const [x0, y0] = a(i), [x1, y1] = b(i);
    return [x0, y0, x1, y1, first(x0), next(x1), random(), random()];
  });
}

/** How far along the duet the first words still stand (from there on), and how far the next ones already do (up to there). */
function fronts(all: Grain[]): { left(at: number): number; come(at: number): number } {
  const n = 200, go = new Float64Array(n + 1).fill(Infinity), sit = new Float64Array(n + 1);
  for (const [, , , , c0, c1, u] of all) {
    const leaves = lead(c0, u) * SPREAD, i = Math.floor(c0 * n), j = Math.floor(c1 * n);
    go[i] = Math.min(go[i]!, leaves);
    sit[j] = Math.max(sit[j]!, leaves + 1 - SPREAD);
  }
  for (let i = n - 1; i >= 0; i--) go[i] = Math.min(go[i]!, go[i + 1]!);
  for (let i = 1; i <= n; i++) sit[i] = Math.max(sit[i]!, sit[i - 1]!);
  return {
    left: at => { let i = 0; while (i <= n && go[i]! <= at) i++; return i > n ? Infinity : i ? i / n : -Infinity; },
    come: at => { let i = 0; while (i <= n && sit[i]! <= at) i++; return i > n ? Infinity : i > 1 ? (i - 1) / n : -Infinity; },
  };
}
