/** Headings the way their letters are drawn: the outline, every point on it and the arms that bend it, exactly over the words. */
import { BEAT } from '../brand/plain.ts';
import type { Outlines } from '../brand/types.ts';
import { letters } from '../draw/index.ts';
import { once, still } from './seen.ts';

const NS = 'http://www.w3.org/2000/svg';
const make = (name: string, attributes: Record<string, string>) => {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
};

/** Every letter of an element, with where the page has put it, in px from the element's own corner. */
export function placesOf(element: Element, box = element.getBoundingClientRect()): { letter: string; x: number; y: number; right: number; bottom: number }[] {
  const range = document.createRange(), walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), all = [];
  for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) for (let i = 0; i < node.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const { left, right, top, bottom, width } = range.getBoundingClientRect();
    if (width) all.push({ letter: node.data[i]!, x: left - box.left, right: right - box.left, y: top - box.top, bottom: bottom - box.top });
  }
  return all;
}

/** Under this size, in px, the points would cover the letters, so there is only the outline. */
const SMALL = 24;

export class Look {
  private readonly font: Outlines;
  private readonly all: HTMLElement[];
  private on = false;
  private width = innerWidth;

  /** Resolves when words may come in: after the opening, if there is one. */
  constructor(font: Outlines, opened: Promise<void>) {
    this.font = font;
    this.all = [...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3), main [data-move=say] > *, footer :is(h2, h3)')].filter(e => !e.querySelector('a, button'));
    for (const element of this.all) {
      const words = document.createElement('span');
      words.append(...element.childNodes);
      element.append(words);
      element.classList.add('look');
    }
    addEventListener('resize', () => { if (innerWidth !== this.width) { this.width = innerWidth; this.retrace(); } });
    void document.fonts.ready.then(() => {
      this.retrace();
      if (still.matches) return;
      for (const element of this.all) if (element.dataset.move === 'look') this.arrive(element, opened);
    });
  }

  /** The outline is there from the start, and the ink follows once somebody sees it. */
  private arrive(element: HTMLElement, opened: Promise<void>): void {
    this.trace(element);
    element.classList.add('open');
    once(element, () => void opened.then(() => setTimeout(() => { element.dataset.filled = ''; element.classList.toggle('open', this.on); }, BEAT * 2)));
  }

  /** Its outline once more, and then the ink. */
  again(element: HTMLElement): void {
    if (still.matches || !this.all.includes(element)) return;
    delete element.dataset.filled;
    this.arrive(element, Promise.resolve());
  }

  show(on: boolean): void {
    this.on = on;
    if (on) for (const element of this.all) this.trace(element);
    for (const element of this.all) element.classList.toggle('open', on || element.dataset.move === 'look' && !still.matches && element.dataset.filled === undefined);
  }

  private retrace(): void { for (const element of this.all) if (element.classList.contains('open')) this.trace(element); }

  private trace(element: HTMLElement): void {
    const words = element.querySelector('span')!, { em, up, down, glyphs } = this.font, size = parseFloat(getComputedStyle(words).fontSize), z = size / em;
    const placed = placesOf(words, element.getBoundingClientRect()).filter(({ letter }) => glyphs[letter]);
    if (!placed.length) return;
    const places = placed.map(({ x, y, bottom }) => ({ x, y: y + (bottom - y - (up + down) * z) / 2 + up * z }));
    const { outline, arms, on, off } = letters(this.font, placed.map(p => p.letter).join('')).paths({ x: 0, y: 0, size, places });
    const svg = make('svg', { 'aria-hidden': 'true' });
    for (const [kind, d] of Object.entries(size < SMALL ? { line: outline } : { arm: arms, line: outline, on, off })) if (d) svg.append(make('path', { class: kind, d }));
    element.querySelector(':scope > svg')?.remove();
    element.append(svg);
  }
}
