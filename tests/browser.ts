/** Runs in the browser, for the tests that need to see something. */
import type { Brand } from '../src/brand/types.ts';
import { duet, product } from '../src/brand/named.ts';
import * as draw from '../src/draw/index.ts';

const NUMBERS = [0, 0.25, 0.5, 0.75, 1];

function surface(width: number, height: number, ground?: string): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const made = canvas.getContext('2d', { willReadFrequently: true })!;
  if (ground) { made.fillStyle = ground; made.fillRect(0, 0, width, height); }
  return made;
}

const pixels = (s: CanvasRenderingContext2D) => s.getImageData(0, 0, s.canvas.width, s.canvas.height).data;

async function picture(url: string, size?: number): Promise<CanvasRenderingContext2D> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const s = surface(size ?? image.width, size ?? image.height);
  s.drawImage(image, 0, 0, s.canvas.width, s.canvas.height);
  return s;
}

/** Every piece at the five numbers, side by side. A product has four rows: made, film, inside, flat. */
function sheet(brand: Brand, name: string, backwards = false): CanvasRenderingContext2D {
  const ground = brand.neutrals.page!.hex, ink = brand.neutrals.primary!.hex, order = NUMBERS.map((at, i) => [at, i] as const);
  if (backwards) order.reverse();
  if (name === 'swash') {
    const s = surface(5 * 240, 3 * 240, ground), piece = draw.swash(brand.leraniode), glade = draw.swash(brand.leraniode, duet(brand, 'glade'));
    for (const [at, i] of order) {
      piece.draw(s, { at, x: i * 240, y: 0, width: 236, height: 236 });
      piece.draw(s, { at, x: i * 240, y: 480, width: 236, height: 236, inside: 1 });
      glade.draw(s, { at, x: i * 240, y: 240, width: 236, height: 160, reach: 0.8 });
    }
    return s;
  }
  if (name === 'dance') {
    const s = surface(5 * 240, 2 * 240, ground), piece = draw.dance(brand.leraniode);
    for (const [at, i] of order) for (const inside of [0, 1]) piece.draw(s, { at, x: i * 240 + 120, y: 120 + inside * 240, size: 230, inside });
    return s;
  }
  if (name === 'canvas') {
    const s = surface(5 * 240, 2 * 150, ground), { leritos, x } = brand.products;
    for (const [at, i] of order) [leritos!, x!].forEach((p, row) => draw.canvas(p.duet).draw(s, { at, x: i * 240, y: row * 150, width: 236, height: 146, ...p.pictures.canvas }));
    return s;
  }
  if (name === 'strip') {
    const s = surface(5 * 240, 2 * 60, ground), piece = draw.strip(duet(brand, 'tide'));
    for (const [at, i] of order) for (const inside of [0, 1]) piece.draw(s, { at, x: i * 240 + 120, y: 30 + inside * 60, size: 230, inside });
    return s;
  }
  if (name === 'letters') {
    const s = surface(5 * 240, 120, ground), piece = draw.letters(brand.outlines, 'Look');
    for (const [at, i] of order) piece.draw(s, { at, x: i * 240 + 10, y: 86, size: 88, ink, arms: brand.neutrals.secondary!.hex, ground });
    return s;
  }
  if (name === 'grains') {
    const s = surface(3 * 400, 2 * 225, ground);
    const words = (text: string, name: string) => {
      const piece = draw.letters(brand.outlines, text), path = new Path2D(piece.paths({ x: 40, y: 250, size: 130 }).outline);
      return { paint: (to: CanvasRenderingContext2D) => to.fill(path), left: 40, right: 40 + piece.width * 130, duet: duet(brand, name) };
    };
    const piece = draw.grains(words('See inside', 'neutral'), words('Underlight', 'paragon'), { width: 800, height: 450 });
    for (const [at, i] of order) piece.draw(s, { at, x: i % 3 * 400, y: Math.floor(i / 3) * 225, width: 400 });
    return s;
  }
  const s = surface(5 * 160, 4 * 160, ground), p = product(brand, name), made = draw.made(p), film = draw.film(p), flat = draw.flat(p);
  for (const [at, i] of order) {
    const to = { at, x: i * 160 + 80, size: 132 };
    made.draw(s, { ...to, y: 80 });
    film.draw(s, { ...to, y: 240 });
    film.draw(s, { ...to, y: 400, inside: 1 });
    flat.draw(s, { ...to, y: 560 });
  }
  return s;
}

const tests = {
  sheet: (brand: Brand, name: string) => sheet(brand, name).canvas.toDataURL(),

  /** Draws the same sheet from the first number to the last, and from the last to the first. */
  twice: (brand: Brand, name: string) => {
    const a = pixels(sheet(brand, name)), b = pixels(sheet(brand, name, true));
    return a.every((v, i) => v === b[i]);
  },

  /** The part of two pictures, from 0 to 1, that anyone could see is different. */
  async apart(a: string, b: string): Promise<number> {
    const [p, q] = await Promise.all([picture(a), picture(b)]);
    if (p.canvas.width !== q.canvas.width || p.canvas.height !== q.canvas.height) return 1;
    const x = pixels(p), y = pixels(q);
    let count = 0;
    for (let i = 0; i < x.length; i += 4) if ([0, 1, 2].some(j => Math.abs(x[i + j]! - y[i + j]!) > 24)) count++;
    return count / (x.length / 4);
  },

  /** How much of a mark is missing, and how much is too much, when it's drawn from its strips. */
  async truth(brand: Brand, name: string): Promise<Record<'film' | 'flat', { missing: number; extra: number }>> {
    const p = product(brand, name), size = 960, should = pixels(await picture(`data:image/svg+xml,${encodeURIComponent(p.mark)}`, size));
    const film = surface(size, size), flat = surface(size, size);
    draw.film(p).draw(film, { at: 1, x: size / 2, y: size / 2, size });
    draw.flat(p).draw(flat, { at: 1, x: size / 2, y: size / 2, size });
    const against = (s: CanvasRenderingContext2D) => {
      const is = pixels(s);
      let all = 0, missing = 0, extra = 0;
      for (let i = 3; i < is.length; i += 4) {
        all += should[i]!;
        missing += Math.max(0, should[i]! - is[i]!);
        extra += Math.max(0, is[i]! - should[i]!);
      }
      return { missing: missing / all, extra: extra / all };
    };
    return { film: against(film), flat: against(flat) };
  },

  /** The part of the film that the flat shape has no colour for, at its worst, on the way from sign to mark. */
  holes: (brand: Brand, name: string) => {
    const p = product(brand, name), size = 480, film = draw.film(p), flat = draw.flat(p), to = { x: size / 2, y: size / 2, size };
    let worst = { at: 0, part: 0 };
    for (let i = 0; i <= 20; i++) {
      const at = i / 20, a = surface(size, size), b = surface(size, size);
      film.draw(a, { ...to, at });
      flat.draw(b, { ...to, at });
      const p1 = pixels(a), p2 = pixels(b);
      let all = 0, holes = 0;
      for (let j = 3; j < p1.length; j += 4) if (p1[j]! > 250) { all++; if (p2[j]! < 5) holes++; }
      if (holes / all > worst.part) worst = { at, part: holes / all };
    }
    return worst;
  },

  /** What is drawn by the pieces that use WebGL, as pictures and as how much of the surface they cover. */
  covered: (brand: Brand) => [draw.film(product(brand, 'leritos')), draw.made(product(brand, 'onix')), draw.dance(brand.leraniode)].map(piece => {
    const s = surface(200, 200);
    piece.draw(s, { at: 1, x: 100, y: 100, size: 190 });
    return pixels(s).filter((v, i) => i % 4 === 3 && v > 127).length / 40000;
  }).concat([0, 1].map(at => {
    const s = surface(300, 200);
    draw.swash(brand.leraniode).draw(s, { at, width: 300, height: 200 });
    return pixels(s).filter((v, i) => i % 4 === 3 && v > 60).length / 60000;
  })),

  /** A piece on a surface that was moved and scaled is the piece drawn there. */
  moved: (brand: Brand, name: string) => {
    const a = surface(400, 400), b = surface(400, 400), piece = draw.film(product(brand, name));
    piece.draw(a, { at: 0.6, x: 220, y: 200, size: 200 });
    b.translate(20, 0);
    b.scale(2, 2);
    piece.draw(b, { at: 0.6, x: 100, y: 100, size: 100 });
    const p = pixels(a), q = pixels(b);
    return p.some(v => v > 0) && p.every((v, i) => v === q[i]);
  },
};
export type Tests = typeof tests;
Object.assign(window, { tests });
