/**
 * The few facts every drawing needs. This file reads no disk, so a page can use it as it is.
 * load() is what checks that these files are right.
 */
import film from '../../brand/film.json' with { type: 'json' };
import motion from '../../brand/motion.json' with { type: 'json' };
import type { Look, Motion, Pace } from './types.ts';

type Curve = Motion['curve'][string];

/** A cubic-bezier as a function of a number from 0 to 1. */
export function ease([x1, y1, x2, y2]: Curve): (x: number) => number {
  const along = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0, high = 1, t = x;
    for (let i = 0; i < 18; i++) {
      if (along(t, x1, x2) < x) low = t; else high = t;
      t = (low + high) / 2;
    }
    return along(t, y1, y2);
  };
}

/** For anything big, or going far. */
export const gentle = ease(motion.curve.gentle.$value as Curve);
/** For small things arriving. */
export const quick = ease(motion.curve.quick.$value as Curve);

const { fold, lean, wave, shade, light, bend } = film.look;
export const LOOK: Look = {
  fold: fold.$value, lean: lean.$value, wave: wave.$value, shade: shade.$value, light: light.$value, bend: bend.$value,
};
export const RIBBON: Pick<Look, 'fold' | 'lean'> = { fold: film.ribbon.fold.$value, lean: film.ribbon.lean.$value };
export const PACE: Pace = { travel: film.pace.travel.$value, arrive: film.pace.arrive.$value, become: film.pace.become.$value, dance: film.pace.dance.$value };
/** What everything on a page lands on, in ms. */
export const BEAT = motion.time.beat.$value.value, LONG = motion.time.long.$value.value;

/** The text of film.json with other numbers in it. A number it doesn't have is refused. */
export function tuned(numbers: Record<string, number>): string {
  const file = structuredClone(film), groups: Record<string, { $value: number }>[] = [file.look, file.pace];
  for (const [name, value] of Object.entries(numbers)) {
    const group = groups.find(group => Object.hasOwn(group, name));
    if (!group) throw new Error(`film.json has no number called "${name}"`);
    group[name]!.$value = value;
  }
  return `${JSON.stringify(file, null, 2)}\n`;
}
