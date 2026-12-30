/** What shape a mark has, from how solid it is at each point. */

/** A square of numbers from 0 to 255. */
export interface Solid { size: number; at: number[] }

/**
 * How far apart two shapes are, against how much of them there is. A point only counts when nothing within one step of it is the same:
 * an edge that is a hair to the side can't be seen.
 */
export function apart(a: Solid, b: Solid): number {
  const { size } = a, on = ({ at }: Solid, x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && at[y * size + x]! > 127;
  let far = 0, all = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (const [one, other] of [[a, b], [b, a]] as const) if (on(one, x, y)) {
    all++;
    if (![-1, 0, 1].some(i => [-1, 0, 1].some(j => on(other, x + i, y + j)))) far++;
  }
  return all ? far / all : 0;
}

/** How much of a shape is lost when it's shown small, against how much of it there is. */
export function lost(large: Solid, small: Solid): number {
  const each = large.size / small.size;
  let wrong = 0, all = 0;
  large.at.forEach((v, i) => {
    const x = Math.floor(i % large.size / each), y = Math.floor(Math.floor(i / large.size) / each), solid = v > 127;
    if (solid) all++;
    if (solid !== small.at[y * small.size + x]! > 127) wrong++;
  });
  return all ? wrong / all : 0;
}
