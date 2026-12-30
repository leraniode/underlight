import type { Product, Shaped } from '../brand/types.ts';
import { becoming, making, type Moving, rows, widest } from './strips.ts';
import type { Surface } from './surface.ts';

export interface Flat {
  /** The shape at one number, made from the strips, as an SVG path on the 96 grid. 0 is the sign, 1 is the mark. */
  path(at: number): string;
  /** The same as a whole SVG file, in the duet. At 1 it is mark.svg itself. */
  svg(at: number): string;
  draw(surface: Surface, to: { at: number; x: number; y: number; size: number }): void;
}

/** A product's mark as a clean flat shape, without any film. */
export function flat(product: Product): Flat {
  const strips = becoming(product), { id, name, mark, duet: { colours: [a, b] } } = product;
  const path = (at: number) => strips(at).filter(strip => widest(strip) > 0.05).map(outline).join('');
  return {
    path,
    svg: at => at >= 1 ? mark : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><title>${name}</title>`
      + `<defs><linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="14" y1="14" x2="82" y2="82"><stop offset="0" stop-color="${a.hex}"/><stop offset="1" stop-color="${b.hex}"/></linearGradient></defs>`
      + `<path d="${path(at)}" fill="url(#${id}-g)"/></svg>\n`,
    draw(surface, { at, x, y, size }) {
      surface.save();
      surface.translate(x - size / 2, y - size / 2);
      surface.scale(size / 96, size / 96);
      const ink = surface.createLinearGradient(14, 14, 82, 82);
      ink.addColorStop(0, a.hex);
      ink.addColorStop(1, b.hex);
      surface.fillStyle = ink;
      surface.fill(new Path2D(path(at)));
      surface.restore();
    },
  };
}

/**
 * Each strip as a path, with the same steps at every moment, so an SVG can move from one to the next by itself. From 0 to 1
 * the sign is made, and from 1 to 2 it becomes the mark. A strip that can't be seen is ''. Fewer points than the film has: it's for something that moves.
 */
export function parts(product: Shaped): (at: number) => string[] {
  const first = making(product), then = becoming(product);
  return at => (at < 1 ? first(at) : then(at - 1)).map(strip => {
    if (widest(strip) < 0.05) return '';
    const all = rows(strip, 1, true).rows, step = (all.length - 1) / FEW, cut = Array.from({ length: FEW + 1 }, (_, i) => all[Math.round(i * step)]!);
    const around: Point[] = [...cut.map((r): Point => [r[0], r[1]]), ...cut.slice(1, -1).toReversed().map((r): Point => [r[2], r[3]])];
    // both edges meet at an end, so its point is there once
    // a curve from the middle of each side to the middle of the next one, through the point between them, so no corner shows
    const middle = (i: number): Point => { const a = around[i]!, b = around[(i + 1) % around.length]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const through = ([x, y]: Point, i: number): Point => { const a = around.at(i - 1)!, b = around[(i + 1) % around.length]!; return [1.5 * x - (a[0] + b[0]) / 4, 1.5 * y - (a[1] + b[1]) / 4]; };
    const point = ([x, y]: Point) => `${+x.toFixed(1)} ${+y.toFixed(1)}`;
    return `M${point(middle(around.length - 1))}Q${around.map((p, i) => `${point(through(p, i))} ${point(middle(i))}`).join(' ')}Z`;
  });
}

const FEW = 36;

type Point = [number, number];

/** Twice the area of a triangle. Under 0 when its corners go the other way round. */
const area = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

const closed = (points: Point[]) => `M${points.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join('L')}Z`;

/**
 * Down one edge of a strip and back up the other, always the same way round, or two strips would make a hole where they
 * cross. In a tight bend a piece can fold over and go the other way: it's added twice, once to undo it and once to fill it.
 */
export function outline(strip: Moving): string {
  const cut = rows(strip, 1).rows, pieces: Point[][] = [];
  for (let i = 1; i < cut.length; i++) {
    const [ax, ay, bx, by] = cut[i - 1]!, [cx, cy, dx, dy] = cut[i]!;
    pieces.push([[ax, ay], [cx, cy], [bx, by]], [[bx, by], [cx, cy], [dx, dy]]);
  }
  const areas = pieces.map(([a, b, c]) => area(a!, b!, c!)), way = Math.sign(areas.reduce((sum, one) => sum + one, 0));
  const edge = [...cut.map((r): Point => [r[0], r[1]]), ...cut.toReversed().map((r): Point => [r[2], r[3]])];
  const folded = pieces.filter((_, i) => areas[i]! * way < -0.001).map(piece => closed(way < 0 ? piece : piece.toReversed()));
  return closed(way < 0 ? edge.toReversed() : edge) + folded.join('').repeat(2);
}
