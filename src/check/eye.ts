/** Runs in a browser. Each of these is sent there by itself, so it can't use anything outside itself. */

/** Any colour CSS knows, as a hex. What isn't a colour is left out. */
export function hexes(written: string[]): [string, string][] {
  const s = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  return written.filter(colour => CSS.supports('color', colour)).map(colour => {
    // without its transparency: what shines through isn't its own
    s.clearRect(0, 0, 1, 1);
    s.fillStyle = colour;
    const plain = s.fillStyle as string, clear = /^#....$|^#.{8}$/.test(colour) ? colour.slice(0, colour.length === 5 ? 4 : 7) : plain.replace(/^rgba\((.*),[^,]*\)$/, 'rgb($1)');
    s.fillStyle = clear;
    s.fillRect(0, 0, 1, 1);
    return [colour, `#${[...s.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('')}`];
  });
}

/** How much of a picture's strong colour is at each part of the circle of hues. */
export async function hues(url: string): Promise<number[]> {
  const image = new Image(), parts = new Array<number>(72).fill(0);
  image.src = url;
  await image.decode();
  const width = Math.min(480, image.width), height = Math.max(1, Math.round(width * image.height / image.width));
  const s = new OffscreenCanvas(width, height).getContext('2d')!;
  s.drawImage(image, 0, 0, width, height);
  const { data } = s.getImageData(0, 0, width, height);
  let all = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 200) continue;
    const [r, g, b] = [0, 1, 2].map(j => { const v = data[i + j]! / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), n = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * n, y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * n;
    if (Math.hypot(x, y) < 0.08) continue;
    parts[Math.floor((Math.atan2(y, x) / Math.PI * 180 + 360) % 360 / 5)]!++;
    all++;
  }
  return all < 20 ? parts.fill(0) : parts.map(part => part / all);
}

/** Puts an SVG on the page, at its end if it moves. Answers whether it has one. */
export function finish(): boolean {
  const svg = document.querySelector('svg')!;
  let ends = !svg.querySelector('[repeatCount="indefinite"]');
  svg.setCurrentTime?.(1e5);
  svg.pauseAnimations?.();
  for (const each of document.getAnimations()) try { each.finish(); } catch { ends = false; }
  return ends;
}

/** Brings what is drawn in an SVG to the corner of the page, as large as fits. `url` is the page as it looks now. */
export async function closer(url: string): Promise<void> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { width, height } = image, s = new OffscreenCanvas(width, height).getContext('2d')!;
  s.drawImage(image, 0, 0);
  const { data } = s.getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let i = 3; i < data.length; i += 4) if (data[i]! > 127) {
    const x = (i >> 2) % width, y = Math.floor((i >> 2) / width);
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  }
  if (right <= left) return;
  const svg = document.querySelector('svg')!, by = Math.min(width / (right - left), height / (bottom - top)), now = parseFloat(svg.style.left) || 0, high = parseFloat(svg.style.top) || 0, is = svg.getBoundingClientRect();
  svg.style.cssText = `position:absolute;width:${is.width * by}px;height:${is.height * by}px;left:${(now - left) * by}px;top:${(high - top) * by}px`;
}

/** How solid a picture is, at `size`. */
export async function solid([url, size]: readonly [string, number]): Promise<number[]> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const s = new OffscreenCanvas(size, size).getContext('2d')!;
  s.imageSmoothingQuality = 'high';
  s.drawImage(image, 0, 0, size, size);
  return [...s.getImageData(0, 0, size, size).data].filter((_, i) => i % 4 === 3);
}

export interface Line { words: string; size: number; inks: [number, number, number, number][]; boxes: [number, number, number, number][] }

/** All words on a page, where they are and which colours they have. Then it hides them, so what is behind them can be seen. */
export function lines(): Line[] {
  const s = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, all: Line[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const read = (colour: string): Line['inks'][0] => {
    s.clearRect(0, 0, 1, 1);
    s.fillStyle = colour;
    s.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = s.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  };
  while (walk.nextNode()) {
    const node = walk.currentNode, words = node.textContent!.replace(/\s+/g, ' ').trim(), on = node.parentElement!;
    if (!words || on.closest('script, style, noscript, template') || !on.checkVisibility({ visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter(({ width, height }) => width > 1 && height > 1).map(r => [r.left + scrollX, r.top + scrollY, r.width, r.height] as Line['boxes'][0]);
    const style = getComputedStyle(on);
    let inks = [read(style.webkitTextFillColor || style.color)], through = 1;
    if (!inks[0]![3]) {
      // words cut out of a background have that one's colours
      let from: Element | null = on;
      while (from && getComputedStyle(from).backgroundClip !== 'text') from = from.parentElement;
      inks = from ? [...getComputedStyle(from).backgroundImage.matchAll(/rgba?\([^)]*\)|(?:oklch|oklab|color)\([^)]*\)/g)].map(([colour]) => read(colour)) : [];
    }
    for (let up: Element | null = on; up; up = up.parentElement) through *= Number(getComputedStyle(up).opacity);
    if (boxes.length && through > 0) all.push({ words: words.length > 60 ? `${words.slice(0, 57)}…` : words, size: parseFloat(style.fontSize), inks: inks.map(([r, g, b, a]) => [r, g, b, a * through]), boxes });
  }
  for (const each of document.querySelectorAll<HTMLElement>('body, body *')) {
    if (getComputedStyle(each).backgroundClip === 'text') each.style.setProperty('background', 'none', 'important');
    each.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    each.style.setProperty('text-shadow', 'none', 'important');
    each.style.setProperty('text-decoration', 'none', 'important');
  }
  return all;
}

/** The colours in some boxes of a picture, a few hundred for each list of boxes. */
export async function behind([url, places]: readonly [string, Line['boxes'][]]): Promise<[number, number, number][][]> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const s = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true })!;
  s.drawImage(image, 0, 0);
  return places.map(boxes => boxes.flatMap(([x, y, w, h]) => {
    const left = Math.max(0, Math.floor(x)), top = Math.max(0, Math.floor(y)), width = Math.min(image.width - left, Math.ceil(w)), height = Math.min(image.height - top, Math.ceil(h));
    if (width < 1 || height < 1) return [];
    const { data } = s.getImageData(left, top, width, height), step = Math.max(1, Math.floor(width * height / 400)) * 4, all: [number, number, number][] = [];
    for (let i = 0; i < data.length; i += step) all.push([data[i]!, data[i + 1]!, data[i + 2]!]);
    return all;
  }));
}
