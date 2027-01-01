/**
 * What is on each picture. A template is a page of a fixed size: a canvas for the film, and HTML or SVG over it.
 * The numbers here are places on that page. Colours, fonts, names and lines come from brand/.
 */
import type { Brand, Product } from '../brand/types.ts';
import { canvas, letters, type Surface, swash } from '../draw/index.ts';
import { placed, tile } from './marks.ts';

/** What a release says. */
export interface Words { version?: string; line?: string }
export interface Made {
  /** What lies over the film. */
  html: string;
  film?: (surface: Surface) => void;
  /** Nothing behind it. */
  clear?: true;
}
export interface Template { width: number; height: number; make(brand: Brand, product: Product, words: Words): Made }

/** Film in a number: larger folds than in a mark, and never so dark that a part of the number is gone. */
const NUMBER = { scale: 1.5, least: 0.26 };
/** How far Leraniode's word reaches in its own file, without the room around it. */
const WORD = '112 98 863 146';
const by = ({ leraniode }: Brand, x: number, y: number, width: number) => placed(leraniode.word, [x, y, width, width * 146 / 863], WORD);
const over = (width: number, height: number, inside: string) => `<svg class="all" viewBox="0 0 ${width} ${height}">${inside}</svg>`;
const escaped = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const ground = (brand: Brand) => brand.neutrals.page!.hex;
/** A line that may be missing. */
const line = (text: string | null | undefined, style: string) => text ? `<p style="${style}">${escaped(text)}</p>` : '';
/** One letter is the mark over again, so then the mark stands alone. */
const alone = ({ name }: Product) => name.length < 2;

/** The mark, cut out of the canvas. */
function cut(surface: Surface, { duet, pictures }: Product, [x, y, size]: readonly number[], shape: CanvasImageSource): void {
  const at = document.createElement('canvas'), { a } = surface.getTransform(), side = Math.round(size! * a);
  at.width = at.height = side;
  const piece = at.getContext('2d')!;
  canvas(duet).draw(piece, { at: 1, width: side, height: side, ...pictures.canvas });
  piece.globalCompositeOperation = 'destination-in';
  piece.drawImage(shape, 0, 0, side, side);
  surface.drawImage(at, x!, y!, size!, size!);
}

/** A name in its own letters as SVG, so a file needs no font. Letters stand as the browser would set them. */
export function name(brand: Brand, text: string, { x, y, size, wide = 0 }: { x: number; y: number; size: number; wide?: number }): { path: string; width: number; ink: [number, number] } {
  const ruler = document.createElement('canvas').getContext('2d')!;
  ruler.font = `600 ${size}px ${brand.type.family.heading![0]}`;
  // any spacing at all keeps two letters from being drawn as one
  ruler.letterSpacing = `${wide * size || 0.001}px`;
  const width = (part: string) => ruler.measureText(part).width, all = [...text];
  // where a letter stands: after everything before it, pulled in as far as the pair is
  let along = x;
  const places = all.map((letter, i) => {
    const before = all[i - 1];
    if (before !== undefined) along += width(before + letter) - width(letter);
    return { x: along, y };
  });
  // what can be seen of it starts a little after its first letter does, and ends a little before
  const across = (letter: string) => (brand.outlines.glyphs[letter] ?? []).flat().flatMap(step => step.filter((_, i) => i % 2 === 0)).map(v => v * size / brand.outlines.em);
  return {
    path: letters(brand.outlines, text).paths({ x, y, size, places }).outline, width: along + width(all.at(-1)!) - x,
    ink: [places[0]!.x + Math.min(...across(all[0]!)), places.at(-1)!.x + Math.max(...across(all.at(-1)!))],
  };
}

/** The size a name is set at: smaller when it would be too wide, so it stays clear of the mark. */
const fitting = (brand: Brand, text: string, size: number, most: number, wide = 0) => +(size * Math.min(1, most / name(brand, text, { x: 0, y: 0, size, wide }).width)).toFixed(1);

const inked = (path: string, id: string, x: number, width: number, { duet: { colours: [a, b] } }: Product) =>
  `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x.toFixed(1)}" y1="0" x2="${(x + width).toFixed(1)}" y2="0"><stop offset="0" stop-color="${a.hex}"/><stop offset="1" stop-color="${b.hex}"/></linearGradient></defs><path d="${path}" fill="url(#${id})"/>`;

/** A version, cut out of one sheet of film. It ends at `right`, or has its middle at `middle`, and a long one is smaller. */
function numbered(surface: Surface, brand: Brand, { duet, pictures }: Product, version: string, { right, middle = 0, y, size, most }: { right?: number; middle?: number; y: number; size: number; most: number }): void {
  const set = (size: number) => name(brand, version, { x: 0, y: size, size, wide: -0.02 }), full = set(size).ink, fits = size * Math.min(1, most / (full[1] - full[0]));
  const { path, ink: [from, to] } = set(fits);
  const { a } = surface.getTransform(), at = document.createElement('canvas'), piece = at.getContext('2d')!, width = to - from, height = fits * 1.1;
  at.width = Math.ceil(width * a);
  at.height = Math.ceil(height * a);
  piece.scale(a, a);
  canvas(duet).draw(piece, { at: 1, width, height, ...pictures.canvas, scale: NUMBER.scale });
  // the duet again, mixed with the ground, wherever a fold is darker than that
  const under = piece.createLinearGradient(0, 0, width, height);
  duet.colours.forEach(({ hex }, i) => under.addColorStop(i, `color-mix(in srgb, ${hex} ${NUMBER.least * 100}%, ${ground(brand)})`));
  piece.globalCompositeOperation = 'lighten';
  piece.fillStyle = under;
  piece.fillRect(0, 0, width, height);
  piece.globalCompositeOperation = 'destination-in';
  piece.translate(-from, 0);
  piece.fill(new Path2D(path));
  surface.drawImage(at, right === undefined ? middle - width / 2 : right - width, y - fits, at.width / a, at.height / a);
}

/** How far a mark reaches across its grid, from its own picture. */
export function reach(shape: CanvasImageSource): [number, number] {
  const size = 960, s = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  s.canvas.width = s.canvas.height = size;
  s.drawImage(shape, 0, 0, size, size);
  const { data } = s.getImageData(0, 0, size, size);
  let from = size, to = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]! > 127) { const x = (i >> 2) % size; from = Math.min(from, x); to = Math.max(to, x + 1); }
  return [from / 10, to / 10];
}

/** What lies over the film in a lockup. It's the same in the SVG file and in the picture. */
function lockup(brand: Brand, product: Product, shape: CanvasImageSource): string {
  const { mark, pictures: { lockup: { size, top, gap } } } = product, sign = by(brand, 899.7, 1010.4, 250.6);
  if (alone(product)) return placed(mark, [824, 360, 400, 400], '8 8 80 80') + sign;
  const [from, to] = reach(shape).map(x => x * size / 96) as [number, number], text = name(brand, product.name, { x: 0, y: 0, size: 179 });
  const [starts, ends] = text.ink, wide = ends - starts, left = 1024 - (to - from + gap + wide) / 2, x = left + to - from + gap;
  return placed(mark, [+(left - from).toFixed(1), top, size, size], '0 0 96 96')
    + inked(name(brand, product.name, { x: x - starts, y: 620.5, size: 179 }).path, 'name', x, wide, product) + sign;
}

/** Everything on the right of the edge, around one middle. */
function edge(brand: Brand, product: Product): string {
  const middle = 1584, sign = by(brand, 1476.9, 779.1, 216), wide = 0.01, most = 1340, box = 290, gap = 46;
  if (alone(product)) return placed(product.mark, [middle - 170, 255, 340, 340], '8 8 80 80') + sign;
  const size = fitting(brand, product.name, 213.5, most - box - gap, wide), { width } = name(brand, product.name, { x: 0, y: 0, size, wide });
  const left = middle - (box + gap + width) / 2, x = left + box + gap;
  // a smaller name still has its middle beside the middle of the mark
  return placed(product.mark, [+left.toFixed(1), 280, box, box], '8 8 80 80')
    + inked(name(brand, product.name, { x, y: 422 + 78 * size / 213.5, size, wide }).path, 'name', x, width, product) + sign;
}

const corners = (brand: Brand, { duet }: Product, width: number, height: number) => (surface: Surface) =>
  swash(brand.leraniode, duet).draw(surface, { at: 1, width, height, reach: 0.72, drift: 12.1 });
const side = (brand: Brand, { duet }: Product) => (surface: Surface) =>
  swash(brand.leraniode, duet).draw(surface, { at: 1, width: 2400, height: 900, side: 0.92, drift: 12 });

/** `shape` is the mark as a picture, which has to be loaded before anything can be cut with it. */
export const TEMPLATES = (shape: CanvasImageSource) => ({
  mark: { width: 512, height: 512, make: (_, { mark }) => ({ clear: true, html: over(96, 96, placed(mark, [0, 0, 96, 96], '0 0 96 96')) }) },
  logo: { width: 512, height: 512, make: (brand, product) => ({ html: tile(product, ground(brand)) }) },
  lockup: { width: 2048, height: 1152, make: (brand, product) => ({ html: over(2048, 1152, lockup(brand, product, shape)), film: corners(brand, product, 2048, 1152) }) },
  edge: { width: 2400, height: 900, make: (brand, product) => ({ html: over(2400, 900, edge(brand, product)), film: side(brand, product) }) },
  header: {
    width: 1600, height: 640,
    make: (brand, product) => ({
      // the name stands on one line, whatever its size
      html: over(1600, 640, by(brand, 86, 72, 150))
        + `<h1 style="left:80px;bottom:244px;font-size:${alone(product) ? 180 : fitting(brand, product.name, 148, 840, -0.015)}px;letter-spacing:-.015em">${product.name}</h1>`
        + line(product.line, 'left:86px;top:396px;width:620px;font-size:34px'),
      film: surface => cut(surface, product, product.pictures.header, shape),
    }),
  },
  /** The header again, for a taller page: 1600 by 800, at four fifths. The words keep their size, and the mark grows until it runs off the sides. */
  preview: {
    width: 1280, height: 640,
    make: (brand, product) => {
      const { header: [x, y, size], preview: grow } = product.pictures, from = x + reach(shape)[0] * size / 96, middle = 400, lower = 80;
      const at = [from + (x - from) * grow, middle + (y + lower - middle) * grow, size * grow].map(n => n * 0.8);
      return {
        html: over(1600, 800, by(brand, 86, 72, 150))
          + `<h1 style="left:64px;bottom:259.2px;padding-bottom:22.4px;font-size:${(alone(product) ? 180 : fitting(brand, product.name, 148, 840, -0.015)) * 0.8}px;letter-spacing:-.015em">${product.name}</h1>`
          + line(product.line, 'left:68.8px;top:380.8px;width:496px;font-size:27.2px'),
        film: surface => cut(surface, product, at, shape),
      };
    },
  },
  /** On a release the number is the news, so it has the film. */
  release: {
    width: 1600, height: 900,
    make: (brand, product, { version = '', line: says }) => ({
      html: over(1600, 900, by(brand, 88, 84, 150))
        + `<div class="foot" style="left:88px;bottom:80px;width:1100px"><h1 style="font-size:${fitting(brand, product.name, 136, 1100, -0.02)}px;letter-spacing:-.02em">${product.name}</h1>${line(says ?? product.line, 'font-size:34px;max-width:508px;text-wrap:pretty')}</div>`,
      film: surface => numbered(surface, brand, product, version, { right: 1512, y: 436, size: 410, most: 1240 }),
    }),
  },
  square: {
    width: 1080, height: 1080,
    make: (brand, product, { version = '', line: says }) => ({
      html: over(1080, 1080, by(brand, 465, 974, 150))
        + `<h1 class="middle" style="top:600px;font-size:${product.name.length > 9 ? 118 : 128}px;letter-spacing:-.02em">${product.name}</h1>`
        + line(says ?? product.line, 'left:80px;right:80px;top:766px;text-wrap:balance;font-size:36px;text-align:center'),
      film: surface => numbered(surface, brand, product, version, { middle: 540, y: 460, size: 410, most: 900 }),
    }),
  },
} satisfies Record<string, Template>);
export type TemplateName = keyof ReturnType<typeof TEMPLATES>;
