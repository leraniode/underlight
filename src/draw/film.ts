import { LOOK } from '../brand/plain.ts';
import type { Colour, Look, Product } from '../brand/types.ts';
import { FRAGMENT, VERTEX } from './film-shader.ts';
import { mix } from './numbers.ts';
import { blit, link, placed, rgb, uniforms, type Surface } from './surface.ts';
import { becoming, making, rows, type Strips, widest } from './strips.ts';

export interface FilmAt {
  /** The one number, from 0 to 1. */
  at: number;
  /** Where the middle of the drawing goes, and how wide its 96 grid is. */
  x: number;
  y: number;
  size: number;
  /** 0 is the film, 1 is the lines it's made of. */
  inside?: number;
  /** How far the folds have travelled. A page moves them as it scrolls. */
  drift?: number;
  look?: Partial<Look>;
}

export interface Film { draw(surface: Surface, to: FilmAt): void }

/** A product's sign turning into its mark. 0 is the sign, 1 is the mark. */
export const film = (product: Product): Film => piece(product, bend => becoming(product, bend));

/** A product's sign being made where it stands, in its own way. 0 is nothing, 1 is the sign. */
export function made(product: Product): Film {
  const strips = making(product);
  return piece(product, () => strips);
}

function piece(product: Product, shapes: (bend: number) => Strips): Film {
  let strips: Strips, bend: number | undefined, key = '', ready: Mesh[] = [];
  return {
    draw(surface, { at, x, y, size, inside = 0, drift = 0, look }) {
      const all = { ...LOOK, ...look }, place = placed(surface, x, y, size);
      if (bend !== all.bend) { strips = shapes(all.bend); bend = all.bend; }
      // a shape is only worked out again when it has changed. Drifting moves the folds, not the shape
      const now = [at, place.size, all.bend, all.fold].join();
      if (key !== now) { ready = strips!(at).flatMap(strip => mesh(strip, place.size, all.fold)); key = now; }
      renderer().draw(surface, ready, { ...place, inside, drift: drift + product.film.phase, look: all, colours: product.duet.colours });
    },
  };
}

/** One strip as triangles. Its places are pixels from the middle of the drawing. */
interface Mesh {
  which: number;
  points: Float32Array;
  rows: number;
  /** Its length and how far it runs over its own start, both in folds. */
  length: number;
  over: number;
}

/** How many pieces a strip is cut into from edge to edge. */
const ACROSS = 10, NUMBERS = 5;
/** How many pixels of soft edge lie outside a strip. */
const SOFT = 0.75;

function mesh(strip: ReturnType<Strips>[number], size: number, fold: number): Mesh[] {
  const z = size / 96;
  if (widest(strip) * z < 0.4) return [];
  const { rows: cut, length } = rows(strip, size > 300 ? 2 : 1), points = new Float32Array(cut.length * (ACROSS + 1) * NUMBERS);
  let o = 0;
  for (const [lx, ly, rx, ry, run] of cut) {
    // a little wider than the strip, so the soft edge lies half inside it and half outside, and the film is never too thin
    const more = Math.min(0.25, SOFT / Math.max(1e-6, Math.hypot(rx - lx, ry - ly) * z));
    for (let j = 0; j <= ACROSS; j++) {
      const h = mix(-more, 1 + more, j / ACROSS), x = mix(lx, rx, h), y = mix(ly, ry, h);
      points[o++] = (x - 48) * z;
      points[o++] = (y - 48) * z;
      points[o++] = run / fold;
      points[o++] = h * 2 - 1;
      points[o++] = (x + y - 28) / 136; // the duet, from 14 14 to 82 82, as in every mark.svg
    }
  }
  return [{ which: strip.which, points, rows: cut.length, length: length / fold, over: strip.over / fold }];
}

interface Drawing { x: number; y: number; size: number; inside: number; drift: number; look: Look; colours: [Colour, Colour] }

const NAMES = ['uRes', 'uAt', 'uA', 'uB', 'uT', 'uLean', 'uWave', 'uShade', 'uLight', 'uIn', 'uWire', 'uOver'] as const;

/** Every film shares one, because a browser only allows a few. */
class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly at: Record<typeof NAMES[number], WebGLUniformLocation | null>;
  private rows = 0;

  constructor() {
    const gl = document.createElement('canvas').getContext('webgl2', { antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('This browser has no WebGL2');
    this.gl = gl;
    const program = link(gl, VERTEX, FRAGMENT);
    gl.useProgram(program);
    this.at = uniforms(gl, program, NAMES);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    for (const [name, count, offset] of [['aP', 2, 0], ['aM', 3, 8]] as const) {
      const where = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, count, gl.FLOAT, false, NUMBERS * 4, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(surface: Surface, strips: Mesh[], { x, y, size, inside, drift, look, colours: [a, b] }: Drawing): void {
    const { gl, at } = this;
    // only the part of the surface the film covers
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const { points } of strips) for (let i = 0; i < points.length; i += NUMBERS) {
      left = Math.min(left, points[i]!); right = Math.max(right, points[i]!);
      top = Math.min(top, points[i + 1]!); bottom = Math.max(bottom, points[i + 1]!);
    }
    // on even pixels: a graphics card works in blocks of two by two, so an edge would change a little as the part moved
    const even = (n: number) => Math.floor(n / 2) * 2;
    left = Math.max(0, even(x + left - 2));
    top = Math.max(0, even(y + top - 2));
    const width = even(Math.min(surface.canvas.width, x + right + 2) - left + 1.999), height = even(Math.min(surface.canvas.height, y + bottom + 2) - top + 1.999);
    if (!(width > 0 && height > 0 && size > 0)) return;

    const { canvas } = gl;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    gl.viewport(0, 0, width, height); // the lower left, which is what blit copies
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(at.uRes, width, height);
    gl.uniform2f(at.uAt, x - left, y - top);
    gl.uniform3f(at.uA, ...rgb(a.hex));
    gl.uniform3f(at.uB, ...rgb(b.hex));
    gl.uniform1f(at.uLean, look.lean);
    gl.uniform1f(at.uWave, look.wave);
    gl.uniform1f(at.uShade, look.shade);
    gl.uniform1f(at.uLight, look.light);
    gl.uniform1f(at.uIn, inside);
    gl.uniform1f(at.uWire, look.fold / 3);
    for (const strip of strips) {
      this.corners(strip.rows);
      gl.uniform1f(at.uT, drift + strip.which * 0.37);
      gl.uniform2f(at.uOver, strip.length, strip.over);
      gl.bufferData(gl.ARRAY_BUFFER, strip.points, gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, (strip.rows - 1) * ACROSS * 6, gl.UNSIGNED_SHORT, 0);
    }
    blit(surface, canvas, width, height, left, top);
  }

  /** The corners of the triangles are the same for every strip, so they're only written when a longer one comes. */
  private corners(rows: number): void {
    if (rows <= this.rows) return;
    this.rows = rows;
    const corners: number[] = [];
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < ACROSS; j++) {
      const a = i * (ACROSS + 1) + j, b = a + ACROSS + 1;
      corners.push(a, b, a + 1, a + 1, b, b + 1);
    }
    this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), this.gl.STATIC_DRAW);
  }
}

let shared: Renderer | undefined;
/** The shared renderer, or a new one when the browser has taken the last one away. */
const renderer = () => shared && !shared.gl.isContextLost() ? shared : shared = new Renderer();
