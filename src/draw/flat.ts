import type { Product } from '../brand/types.ts';
import { becoming, type Moving, rows, widest } from './strips.ts';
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
