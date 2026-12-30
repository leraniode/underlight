/** Colours in files made of text. */
import type { Brand, Colour } from '../brand/types.ts';
import { about, duetOf, type Finding } from './finding.ts';

/** Pictures and fonts inside a file are no text. */
export const withoutData = (text: string) => text.replace(/data:[^"')\s]+/g, '');

const PLAIN = /^(none|inherit|initial|unset|transparent|currentcolor|white|black|url|var|freeze|remove|context-fill|context-stroke)$/i;

/** Every colour a file names, as it's written there. */
export function named(text: string): string[] {
  const all = withoutData(text), found = new Set<string>();
  for (const [hex] of all.matchAll(/(?<![&\w/])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/gi)) found.add(hex.toLowerCase());
  for (const [call] of all.matchAll(/\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab)\([^()]*\)/gi)) found.add(call.toLowerCase());
  for (const [, word = ''] of all.matchAll(/(?<![\w-])(?:fill|stroke|stop-color|flood-color|color|background|background-color|border-color)\s*(?:=\s*["']|:\s*)([a-z]+)(?=\s*["';}!])/gi)) if (!PLAIN.test(word)) found.add(word.toLowerCase());
  return [...found];
}

type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
/** Colours are written in whole steps, so a mix may be this far off. */
const NEAR = 2.5;

/** Whether a colour is somewhere on the way from one to another. */
function between(c: Rgb, a: Rgb, b: Rgb): boolean {
  const way = b.map((v, i) => v - a[i]!), long = way.reduce((all, v) => all + v * v, 0);
  const at = long && Math.min(1, Math.max(0, way.reduce((all, v, i) => all + v * (c[i]! - a[i]!), 0) / long));
  return c.every((v, i) => Math.abs(v - a[i]! - way[i]! * at) <= NEAR);
}

const LIGHT = '#ffffff', DARK = '#000000';

/**
 * A tone may be mixed with the other one in its duet. Film also mixes it with light at its edge, and with the ground in its folds.
 * `hexes` has every colour of the file: how it's written, and its hex.
 */
export function wrongColours(brand: Brand, file: string, text: string, hexes: [string, string][]): Finding[] {
  const product = about(brand, file), all = [...Object.values(brand.tones), ...Object.values(brand.neutrals)];
  const duets = product ? [product.duet, ...(/leraniode/i.test(text) ? [brand.leraniode.duet] : [])] : Object.values(brand.duets);
  const ground = brand.neutrals.page!.hex, exact = new Set([LIGHT, DARK, ...Object.values(brand.neutrals).map(({ hex }) => hex)]);
  const right = (hex: string) => exact.has(hex) || duets.some(({ colours }) => {
    const [a, b] = colours.map(({ hex }) => rgb(hex)) as [Rgb, Rgb], c = rgb(hex);
    return between(c, a, b) || [a, b].some(tone => between(c, tone, rgb(LIGHT)) || between(c, tone, rgb(ground)));
  });
  const called = (hex: string): Colour | undefined => all.find(colour => colour.hex === hex);
  return hexes.filter(([, hex]) => !right(hex)).map(([written, hex]) => {
    const name = called(hex)?.name;
    return {
      file,
      found: name ? `${hex} (${name})` : written === hex ? hex : `${written}, which is ${hex}`,
      expected: product && name ? `a colour of ${duetOf(product)}` : 'a colour from brand/colour.json',
    };
  });
}

/** How far around the circle of hues a picture's colours may be from its duet. */
const AROUND = 15;
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** `hues` has how much of a picture's strong colour is at each part of the circle, and adds up to 1. */
export function wrongHues(brand: Brand, file: string, hues: number[]): Finding[] {
  const product = about(brand, file);
  if (!product) return [];
  // the neutral duet has a hue too, but nobody can see it
  const duets = [product.duet, brand.leraniode.duet].filter(({ name }) => name !== 'neutral').map(({ colours: [a, b] }) => [a.oklch[2], turn(a.oklch[2], b.oklch[2])] as const);
  const tones = Object.values(brand.tones), stray = new Map<string, number>();
  hues.forEach((part, i) => {
    const hue = (i + 0.5) * 360 / hues.length;
    if (!part || duets.some(([start, long]) => { const at = turn(start, hue) * Math.sign(long); return at > -AROUND && at < Math.abs(long) + AROUND; })) return;
    const near = tones.reduce((a, b) => Math.abs(turn(a.oklch[2], hue)) < Math.abs(turn(b.oklch[2], hue)) ? a : b).name;
    stray.set(near, (stray.get(near) ?? 0) + part);
  });
  return [...stray].filter(([, part]) => part > brand.limits.stray)
    .map(([near, part]) => ({ file, found: `${Math.round(part * 100)}% of its colour near ${near}`, expected: duetOf(product) }));
}
