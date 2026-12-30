import type { Duet, Leraniode, Sheet } from '../brand/types.ts';
import { limit, mix, smooth } from './numbers.ts';
import { blit, link, placed, rgb, sharing, type Surface, uniforms } from './surface.ts';
import { OPENING, OPENING_VERTEX, PLAIN, PLAIN_VERTEX } from './swash-shader.ts';

export interface SwashAt {
  /** 0 is the mark, 1 is the corners. */
  at: number;
  /** The part of the surface it fills. */
  x?: number;
  y?: number;
  width: number;
  height: number;
  /** Where the mark is, from the middle, and how large. In parts of the shorter side, y up. */
  mark?: { x: number; y: number; size: number };
  /** At 0, how much of the mark is there. */
  form?: number;
  /** 0 is the corners, 1 is along the top and the bottom. */
  band?: number;
  /** 1 fills the corners, less keeps clear of what is between them. */
  reach?: number;
  /** Over 0: one set of sheets from the left edge in both colours, and how far they come. For strips and footers. */
  side?: number;
  /** How far the sheets have drifted. A page moves them a little at a time. */
  drift?: number;
  /** 0 is the film, 1 is the lines it's made of. */
  inside?: number;
  /** Draws it smaller and stretches it, for slow machines and very large screens. */
  scale?: number;
}

export interface Swash { draw(surface: Surface, to: SwashAt): void }

/** Leraniode's background, and its mark opening into it. It wears Leraniode's duet, or a product's. */
export function swash(leraniode: Leraniode, duet: Duet = leraniode.duet): Swash {
  return {
    draw(surface, { at, x = 0, y = 0, width, height, scale = 1, ...rest }) {
      const start = placed(surface, x, y, 1), left = Math.round(start.x), top = Math.round(start.y);
      const wide = Math.round(width * start.size), high = Math.round(height * start.size);
      if (wide < 1 || high < 1) return;
      const renderer = shared(leraniode);
      if (!renderer) return plain(surface, leraniode, duet, limit(at), { x, y, width, height, ...rest });
      const w = Math.max(1, Math.round(wide * scale)), h = Math.max(1, Math.round(high * scale));
      renderer.draw(w, h, limit(at), duet, rest);
      blit(surface, renderer.gl.canvas, w, h, left, top, wide, high);
    },
  };
}

const shared = sharing((gl, leraniode: Leraniode) => new Renderer(gl, leraniode));

/** Without WebGL: the mark, or the corners as flat sheets. */
function plain(surface: Surface, { outline }: Leraniode, duet: Duet, at: number, { x, y, width, height, mark = { x: 0, y: 0, size: 0.4 }, form = 1, band = 0, reach = 1, drift = 0 }: How & { x: number; y: number; width: number; height: number }): void {
  const short = Math.min(width, height), [hx, hy] = [width / 2 / short, height / 2 / short], [a, b] = duet.colours, path = new Path2D();
  surface.save();
  surface.beginPath();
  surface.rect(x, y, width, height);
  surface.clip();
  surface.translate(x + width / 2, y + height / 2);
  surface.scale(short, short);
  if (at < 0.5) {
    surface.translate(mark.x, -mark.y);
    surface.scale(mark.size, mark.size);
    const ink = surface.createLinearGradient(-0.3, -0.3, 0.34, 0.22);
    ink.addColorStop(0, a.hex);
    ink.addColorStop(1, b.hex);
    outline.forEach(([px, py], i) => i ? path.lineTo(px, py) : path.moveTo(px, py));
    surface.fillStyle = ink;
    surface.globalAlpha = form;
    surface.fill(path);
  } else SEEDS.forEach((seed, corner) => {
    surface.save();
    if (corner) surface.rotate(Math.PI);
    surface.translate(-hx, -hy);
    surface.rotate(-tilt(hx, hy, smooth(band)));
    surface.fillStyle = duet.colours[corner]!.hex;
    surface.globalAlpha = 0.42;
    for (let sheet = 0; sheet < 3; sheet++) {
      const edge = new Path2D();
      edge.moveTo(-2, -3);
      for (let u = -2; u <= 2 * hx + 2; u += 0.03) edge.lineTo(u, outer(u, hx, hy, seed, drift, smooth(band), reach) - sheet * 0.09);
      edge.lineTo(2 * hx + 2, -3);
      surface.fill(edge);
    }
    surface.restore();
  });
  surface.restore();
}

/** How far the edge in a corner leans. */
const tilt = (hx: number, hy: number, band: number) => mix(mix(0.78, 0.56, limit(hx / hy - 0.6)), 0, band);

type How = Omit<SwashAt, 'at' | 'x' | 'y' | 'width' | 'height' | 'scale'>;

/** What each corner's sheets start from, so the two are never the same. */
const SEEDS = [2.4, 3.3] as const;
const SHARED = ['uRes', 'uHalf', 'uT', 'uBand', 'uSide', 'uReach', 'uA', 'uB', 'uIn'] as const;
/** How many numbers a point of the sheet has: its place, its place in the corner, its place in the mark, and how far along it is. */
const NUMBERS = 8;

const slowest = (x: number) => { const t = limit(x); return t * t * t * (t * (t * 6 - 15) + 10); };

class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly sheet: Sheet;
  private readonly plain; private readonly plainAt; private readonly screen;
  private readonly opening; private readonly openingAt; private readonly film;
  private readonly points: Float32Array;

  constructor(gl: WebGL2RenderingContext, { outline, sheet }: Leraniode) {
    this.gl = gl;
    this.sheet = sheet;
    this.points = new Float32Array(sheet.p.length / 2 * NUMBERS);

    this.plain = link(gl, PLAIN_VERTEX, PLAIN);
    this.plainAt = uniforms(gl, this.plain, [...SHARED, 'uGrow', 'uMark', 'uForm'] as const);
    this.screen = gl.createVertexArray();
    gl.bindVertexArray(this.screen);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(this.plain, 'a');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, EDGE, EDGE, 0, gl.RED, gl.FLOAT, distances(outline));
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);

    this.opening = link(gl, OPENING_VERTEX, OPENING);
    this.openingAt = uniforms(gl, this.opening, [...SHARED, 'uSg'] as const);
    this.film = gl.createVertexArray();
    gl.bindVertexArray(this.film);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    ['aP', 'aQ', 'aM', 'aK'].forEach((name, i) => {
      const where = gl.getAttribLocation(this.opening, name);
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, 2, gl.FLOAT, false, NUMBERS * 4, i * 8);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sheet.t), gl.STATIC_DRAW);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(w: number, h: number, at: number, duet: Duet, { mark = { x: 0, y: 0, size: 0.4 }, form = 1, band = 0, reach = 1, side = 0, drift = 0, inside = 0 }: How): void {
    const { gl } = this, { canvas } = gl, short = Math.min(w, h), half: [number, number] = [w / 2 / short, h / 2 / short], open = at < 1 && form >= 1 && !side;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    // the shaders count pixels from the lower left, so that is where it draws
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const program = open ? this.opening : this.plain, to = open ? this.openingAt : this.plainAt, [a, b] = duet.colours;
    gl.useProgram(program);
    gl.uniform2f(to.uRes, w, h);
    gl.uniform2f(to.uHalf, ...half);
    gl.uniform1f(to.uT, drift);
    gl.uniform1f(to.uBand, smooth(band));
    gl.uniform1f(to.uSide, side);
    gl.uniform1f(to.uReach, reach);
    gl.uniform1f(to.uIn, inside);
    gl.uniform3f(to.uA, ...rgb(a.hex));
    gl.uniform3f(to.uB, ...rgb(b.hex));
    if (open) return this.open(at, half, mark, smooth(band), reach, drift);
    gl.bindVertexArray(this.screen);
    gl.disable(gl.BLEND);
    gl.uniform1f(this.plainAt.uGrow, at >= 1 || side ? 1 : 0);
    gl.uniform3f(this.plainAt.uMark, mark.x, mark.y, mark.size);
    gl.uniform1f(this.plainAt.uForm, at >= 1 || side ? 0 : form);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private open(at: number, [hx, hy]: [number, number], mark: { x: number; y: number; size: number }, band: number, reach: number, drift: number): void {
    const { gl, sheet: { n: rim, p, s: places, t }, points: v } = this;
    const angle = tilt(hx, hy, band), cos = Math.cos(angle), sin = Math.sin(angle);
    const far = Math.hypot(hx, hy), dx = hx / far, dy = -hy / far;
    gl.bindVertexArray(this.film);
    gl.enable(gl.BLEND);
    SEEDS.forEach((seed, corner) => {
      const sign = corner ? 1 : -1, edge = (u: number) => outer(u, hx, hy, seed, drift, band, reach);
      // the stretch of the edge that crosses the screen, and enough more that the sheet's two tips lie outside it
      let start = Infinity, end = -Infinity;
      for (let i = 0; i <= 160; i++) {
        const u = -1.5 + i * (2 * hx + 3) / 160, d = edge(u), x = u * cos + d * sin, y = u * sin - d * cos;
        if (x > -0.06 && x < 2 * hx + 0.06 && y < 0.06 && y > -2 * hy - 0.06) { start = Math.min(start, u); end = Math.max(end, u); }
      }
      if (end < start) { start = 0; end = hx; }
      const more = 0.12 + 0.22 * (end - start);
      start -= more;
      end += more;
      const inner = more / (end - start), edges = Array.from({ length: 129 }, (_, i) => edge(mix(start, end, i / 128)));

      for (let i = 0; i < p.length / 2; i++) {
        const mx = p[2 * i]! / 1e4, my = -p[2 * i + 1]! / 1e4, s0 = places[2 * i]! / 1e6, z0 = places[2 * i + 1]! / 1e6;
        const s = corner ? 1 - s0 : s0, z = corner ? 1 - z0 : z0;
        // its place in the corner
        const e = Math.min(127.999, s * 128), j = Math.floor(e), top = mix(edges[j]!, edges[j + 1]!, e - j);
        const deep = mix(top, -0.10, z * smooth(Math.min(s, 1 - s) / inner)), u = mix(start, end, s);
        const qx = -hx + u * cos + deep * sin, qy = hy + u * sin - deep * cos;
        // the side nearest its corner leaves first, the rest follows
        const ahead = limit(0.5 + sign * (mx * dx + my * dy) * 0.95), k = slowest(at * 1.30 - (1 - ahead) * 0.30);
        // on the way its points draw in, so by the time it reaches the corner it is one soft sheet
        const soft = smooth(k / 0.8), w = (2 * z0 - 1) * Math.sqrt(s0 * (1 - s0));
        const lx = -0.158 + 0.316 * s0 - 0.78 * w, ly = -0.35 + 0.70 * s0 + 0.34 * w;
        v.set([
          mix(mark.x + mix(mx, lx, soft) * mark.size, -sign * qx, k), mix(mark.y + mix(my, ly, soft) * mark.size, -sign * qy, k),
          qx, qy, mx, -my, k, i < rim ? 0 : 1,
        ], i * NUMBERS);
      }
      gl.uniform1f(this.openingAt.uSg, sign);
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, t.length, gl.UNSIGNED_SHORT, 0);
    });
  }
}

/** The outermost sheet's edge in one corner, the same sum the shader does: u runs along it, and the answer is how deep it lies. */
function outer(u: number, hx: number, hy: number, seed: number, drift: number, band: number, reach: number): number {
  const wide = limit(hx / hy - 0.6), k = mix(mix(5.6, 4.7, wide), 6.2831 * mix(0.9, 1.25, wide) / (2 * hx), band);
  const height = mix(0.118, 0.048, band) * mix(1, reach, 0.6), base = mix(0.5, 0.165, band) * reach;
  const phase = seed + 0.55 * Math.sin(drift * 0.21 + seed) + drift * mix(0.015, 0.09, band);
  let deep = base;
  for (let i = 0; i < 12; i++) {
    const x = k * (u + 0.05 * Math.sin(deep * 5 + drift * 0.11 + seed)) + phase;
    deep = base + height * (Math.sin(x) + 0.20 * Math.sin(1.9 * x + seed));
  }
  return deep;
}

/** How many places across the distances are worked out for, over one and a half times the mark. */
const EDGE = 256;

/** How far every place is from the mark's edge, so it stays sharp at any size. Inside is under 0. */
function distances(edge: [number, number][]): Float32Array {
  const out = new Float32Array(EDGE * EDGE);
  for (let j = 0; j < EDGE; j++) for (let i = 0; i < EDGE; i++) {
    const x = ((i + 0.5) / EDGE - 0.5) * 1.5, y = ((j + 0.5) / EDGE - 0.5) * 1.5;
    let best = Infinity, inside = false, [x2, y2] = edge.at(-1)!;
    for (const [x1, y1] of edge) {
      const dx = x2 - x1, dy = y2 - y1, h = limit(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1e-9));
      best = Math.min(best, (x - x1 - dx * h) ** 2 + (y - y1 - dy * h) ** 2);
      if (y1 > y !== y2 > y && x < dx * (y - y1) / dy + x1) inside = !inside;
      x2 = x1; y2 = y1;
    }
    out[j * EDGE + i] = Math.sqrt(best) * (inside ? -1 : 1);
  }
  return out;
}
