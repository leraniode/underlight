/**
 * Say: lines that take each other's place. The grains of one settle as the next. The scroll picks the line, and the move
 * plays to it, so it never stops halfway with words nobody can read. With less motion the lines just stand under each other.
 */
import { BEAT } from '../brand/plain.ts';
import type { Colour, Duet } from '../brand/types.ts';
import { type Grains, grains, type Words } from '../draw/index.ts';
import { limit } from '../draw/numbers.ts';
import type { Clock } from './clock.ts';
import { placesOf } from './look.ts';
import { still } from './seen.ts';

const LASTS = 3;

export function say(ink: Colour, clock: Clock): void {
  if (still.matches) return;
  for (const element of document.querySelectorAll<HTMLElement>('[data-move=say]')) if (element.children.length > 1) new Say(element, { name: 'ink', colours: [ink, ink] }, clock);
}

class Say {
  private readonly element: HTMLElement;
  private readonly hold = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly lines: HTMLElement[];
  private readonly duet: Duet;
  private readonly ready = new Map<string, Grains>();
  private now = 0;
  private going: { from: number; to: number; start: number } | undefined;

  constructor(element: HTMLElement, duet: Duet, clock: Clock) {
    this.element = element;
    this.duet = duet;
    this.lines = [...element.children] as HTMLElement[];
    this.canvas.setAttribute('aria-hidden', 'true');
    this.hold.className = 'hold';
    this.hold.append(...this.lines, this.canvas);
    element.append(this.hold);
    element.classList.add('says');
    element.style.setProperty('--lines', String(this.lines.length));
    this.lines.forEach((line, i) => line.classList.toggle('said', i === 0));
    clock.add(now => this.tick(now));
    addEventListener('scroll', () => clock.wake(), { passive: true });
    addEventListener('resize', () => { this.ready.clear(); clock.wake(); });
  }

  private tick(now: number): boolean {
    const box = this.element.getBoundingClientRect(), n = this.lines.length;
    if (!this.going) {
      const to = Math.min(n - 1, Math.floor(limit(-box.top / (box.height - innerHeight)) * n));
      if (to === this.now) return false;
      // nobody is looking, or they are looking inside: the words are just there
      if (box.bottom < 0 || box.top > innerHeight || document.documentElement.hasAttribute('data-inside')) { this.stand(to); return false; }
      this.going = { from: this.now, to, start: now };
      for (const line of this.lines) line.classList.remove('said');
    }
    const { from, to, start } = this.going, at = limit((now - start) / (BEAT * LASTS)), { canvas } = this, dots = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots), surface = canvas.getContext('2d')!;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    surface.setTransform(1, 0, 0, 1, 0, 0);
    surface.clearRect(0, 0, w, h);
    if (at < 1) {
      surface.setTransform(dots, 0, 0, dots, 0, 0);
      const [a, b] = from < to ? [from, to] : [to, from];
      this.between(a, b).draw(surface, { at: from < to ? at : 1 - at, x: 0, y: 0, width: canvas.clientWidth });
      return true;
    }
    this.going = undefined;
    this.stand(to);
    return this.tick(now);
  }

  private stand(line: number): void {
    this.now = line;
    this.lines.forEach((one, i) => one.classList.toggle('said', i === line));
  }

  private between(a: number, b: number): Grains {
    const key = `${a} ${b}`, known = this.ready.get(key);
    if (known) return known;
    const made = grains(this.words(a), this.words(b), { width: this.canvas.clientWidth, height: this.canvas.clientHeight });
    this.ready.set(key, made);
    return made;
  }

  /** The words of a line, painted exactly where the page has them. */
  private words(line: number): Words {
    const words = this.lines[line]!.querySelector('span') ?? this.lines[line]!, { fontWeight, fontSize, fontFamily } = getComputedStyle(words), font = `${fontWeight} ${fontSize} ${fontFamily}`;
    const places = placesOf(words, this.canvas.getBoundingClientRect());
    return {
      left: Math.min(...places.map(p => p.x)), right: Math.max(...places.map(p => p.right)), duet: this.duet,
      paint(surface) {
        surface.font = font;
        const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = surface.measureText('x');
        for (const { letter, x, y, bottom } of places) surface.fillText(letter, x, y + (bottom - y - up - down) / 2 + up);
      },
    };
  }
}
