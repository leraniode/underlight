/** A product's marks as SVG files. They need no browser. */
import { BEAT, PACE } from '../brand/plain.ts';
import type { Product } from '../brand/types.ts';
import { parts } from '../draw/flat.ts';

/** The mark in one colour, for places that have only one. */
export const plain = (svg: string, hex: string) => svg.replace(/<linearGradient[^]*?<\/linearGradient>/g, '').replace('<defs></defs>', '').replace(/url\(#(?!clip)[\w-]+\)/g, hex);

/** An SVG inside another one, at a place. `from` is the part of it to show. */
export const placed = (svg: string, [x, y, width, height]: number[], from: string) =>
  svg.replace(/^<svg[^>]*>/, `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${from}">`).replace(/<title>[^<]*<\/title>/, '').trimEnd();

/** The mark on its square, for places a picture has to fill. */
export const tile = ({ name, mark }: Product, ground: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${name}"><title>${name}</title>`
  + `<rect width="512" height="512" fill="${ground}"/>${placed(mark, [96, 96, 320, 320], '8 8 80 80')}</svg>`;

/** How many moments a second it knows. The browser moves between them. */
const MOMENTS = 7;

/** On its way a strip can go past the edge of the file. Then that moment is drawn in, around the middle. The mark itself never does. */
function within(moment: string[]): string[] {
  const middle = 48, most = Math.max(0, ...(moment.join(' ').match(/-?[\d.]+/g)?.map(v => Math.abs(+v - middle)) ?? []));
  return most <= middle ? moment : moment.map(d => d.replace(/-?[\d.]+/g, v => String(+(middle + (+v - middle) * middle / most).toFixed(1))));
}

/** The sign being made and becoming the mark, once. Where motion is off it's the mark, and it ends as the mark itself. */
export function animated(product: Product): string {
  const { name, mark, duet: { colours: [a, b] } } = product, at = parts(product);
  const wait = 1, beats = PACE.arrive + wait + PACE.become, seconds = beats * BEAT / 1000, count = Math.round(seconds * MOMENTS);
  const moments = Array.from({ length: count + 1 }, (_, i) => {
    const beat = i / count * beats;
    return within(at(beat < PACE.arrive ? beat / PACE.arrive : beat < PACE.arrive + wait ? 1 : 1 + (beat - PACE.arrive - wait) / PACE.become));
  });
  const strips = moments[0]!.map((_, i) => {
    const seen = moments.map(moment => moment[i]!);
    // until a strip can be seen it waits as one point, where it will start
    const values = seen.map((d, j) => d || (([, x, y]) => (seen.find(Boolean) ?? '').replace(/-?[\d.]+ -?[\d.]+/g, `${x} ${y}`))((seen.slice(j).find(Boolean) ?? seen.slice(0, j).findLast(Boolean) ?? '').match(/M(\S+) ([^Q]+)/) ?? []));
    return `<path d="${values[0]}"><animate attributeName="d" dur="${seconds}s" fill="freeze" values="${values.join(';')}"/></path>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><title>${name} mark</title>`
    + `<style>.still{animation:still ${seconds}s step-end}@keyframes still{from{opacity:0}to{opacity:1}}.move{opacity:0;animation:move ${seconds}s step-end}@keyframes move{from{opacity:1}to{opacity:0}}@media(prefers-reduced-motion:reduce){.still,.move{animation:none}}</style>`
    + `<defs><linearGradient id="move" gradientUnits="userSpaceOnUse" x1="14" y1="14" x2="82" y2="82"><stop offset="0" stop-color="${a.hex}"/><stop offset="1" stop-color="${b.hex}"/></linearGradient></defs>`
    + `<g class="move" fill="url(#move)">${strips.join('')}</g><g class="still">${placed(mark, [0, 0, 96, 96], '0 0 96 96')}</g></svg>`;
}
