/** Whether words can be read. */
import type { Limits } from '../brand/types.ts';
import type { Finding } from './finding.ts';

type Rgb = [number, number, number];
/** Some words on a page, with the colours they have and the colours behind them. */
export interface Seen { words: string; size: number; inks: [number, number, number, number][]; behind: Rgb[] }

const light = (c: Rgb) => c.map(v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((all, v, i) => all + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: Rgb, b: Rgb) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** One bright pixel isn't a bright ground, so the worst part of the words counts. */
const PART = 0.05;

export function faint(limits: Limits, file: string, seen: Seen[]): Finding[] {
  return seen.flatMap(({ words, size, inks, behind }) => {
    if (!inks.length || !behind.length) return [];
    const worst = Math.min(...inks.map(([r, g, b, alpha]) => {
      const each = behind.map(ground => contrast([r, g, b].map((v, i) => v * alpha + ground[i]! * (1 - alpha)) as Rgb, ground)).sort((a, b) => a - b);
      return each[Math.floor(each.length * PART)]!;
    }));
    const least = size >= limits.large ? limits.largeContrast : limits.contrast;
    // rounded down, so it never says 4.5 is too little
    return worst < least ? [{ file, found: `"${words}" at ${Math.floor(worst * 10) / 10} to 1`, expected: `${least} to 1 or better` }] : [];
  });
}
