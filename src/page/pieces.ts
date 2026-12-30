/** The film on a page: every canvas with data-film, and the two ribbons of Dance. */
import { BEAT, gentle, LONG, LOOK, PACE } from '../brand/plain.ts';
import type { Look, Pace } from '../brand/types.ts';
import { dance, type Film, film, made, strip } from '../draw/index.ts';
import { limit } from '../draw/numbers.ts';
import { type Clock, Follow } from './clock.ts';
import type { Facts } from './facts.ts';
import { once, still } from './seen.ts';

/** How soon the folds follow the scroll, in ms. */
const SOON = 170;
/** How far they run when a piece is asked to. */
const RUN = 0.5;

/**
 * One canvas. Where it is goes from 0 to `end`. For a product it is made up to 1 and becomes its mark up to 2, so both
 * moves are one line and it can stop or turn round anywhere on it.
 */
interface Piece {
  canvas: HTMLCanvasElement;
  surface: CanvasRenderingContext2D;
  at: number;
  draw: (at: number, to: Parameters<Film['draw']>[1]) => void;
  going?: { from: number; to: number; start: number; lasts: number } | undefined;
  way: Follow;
  /** Folds that run without a scroll, because somebody asked. */
  drift: number;
  run?: { from: number; start: number; lasts: number } | undefined;
  /** Where it starts, and where it ends. */
  from: number;
  to: number;
  watch?: (at: number) => void;
  seen: boolean;
  stale: boolean;
}

/** A piece, for a page that has something of its own to do with it. */
export interface Handle {
  /** Where it goes: 0 is nothing, 1 is its sign, 2 is its mark. For a strip and for Dance, 1 is all of it. */
  go(to: number): void;
  /** There at once. */
  show(at: number): void;
  /** From its start to its end again. */
  again(): void;
  /** Its folds run for a while, in ms. */
  run(lasts: number): void;
  /** Turns it into another product on this page. */
  become(product: string): void;
  /** Told each time it has moved. */
  watch(then: (at: number) => void): void;
}

export class Pieces {
  private tuned: Look & Pace = { ...LOOK, ...PACE };
  private readonly facts: Facts;
  private readonly all = new Map<Element, Piece>();
  private readonly clock: Clock;
  private inside = 0;
  private want = 0;

  constructor(facts: Facts, clock: Clock) {
    this.clock = clock;
    this.facts = facts;
    clock.add((now, passed) => this.tick(now, passed));
    clock.onsmaller(() => this.touch());
    const seen = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) { const piece = this.all.get(target)!; piece.seen = isIntersecting; piece.stale = true; }
      clock.wake();
    });
    const sized = new ResizeObserver(entries => { for (const { target } of entries) this.all.get(target)!.stale = true; clock.wake(); });
    addEventListener('scroll', () => this.touch(), { passive: true });

    for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-film], canvas[data-move=dance]')) {
      const [from, to, draw] = this.drawing(canvas);
      const piece: Piece = { canvas, surface: canvas.getContext('2d')!, at: still.matches ? to : from, from, to, draw, way: new Follow(SOON), drift: 0, seen: false, stale: true };
      this.all.set(canvas, piece);
      seen.observe(canvas);
      sized.observe(canvas);
      if (from !== to) once(canvas, () => this.go(piece, to));
      const button = canvas.closest('button');
      if (button && to === 2) button.addEventListener('click', () => this.go(piece, (piece.going?.to ?? piece.at) > 1.5 ? 1 : 2));
    }
  }

  /** Where a canvas starts, where it ends, and what draws it. */
  private drawing(canvas: HTMLCanvasElement): [number, number, Piece['draw']] {
    const { facts } = this, { film: name, duet } = canvas.dataset, surface = canvas.getContext('2d')!, moves = canvas.dataset.move?.split(/\s+/) ?? [];
    if (!name || name === 'strip') {
      const piece = name ? strip(facts.duets[duet!]!) : dance(facts.leraniode);
      return [name ? 1 : 0, 1, (at, to) => piece.draw(surface, { ...to, at })];
    }
    const shape = facts.products[name];
    if (!shape) throw new Error(`This page has no product called "${name}"`);
    const first = made(shape), then = film(shape), arrives = moves.includes('arrive'), becomes = moves.includes('become');
    return [arrives ? 0 : becomes ? 1 : 2, arrives && !becomes ? 1 : 2, (at, to) => at < 1 ? first.draw(surface, { ...to, at }) : then.draw(surface, { ...to, at: at - 1 })];
  }

  /** Changes how all film on the page looks and moves. */
  tune(numbers: Partial<Look & Pace>): void { Object.assign(this.tuned, numbers); this.touch(); }

  of(canvas: Element): Handle {
    const piece = this.all.get(canvas);
    if (!piece) throw new Error('That is not a piece of film');
    const show = (at: number) => { piece.going = undefined; piece.at = at; piece.stale = true; piece.watch?.(at); this.clock.wake(); };
    return {
      show,
      go: to => this.go(piece, to),
      again: () => { show(piece.from); this.go(piece, piece.to); },
      run: lasts => { if (!still.matches) { piece.run = { from: piece.drift, start: 0, lasts }; this.clock.wake(); } },
      become: product => {
        piece.canvas.dataset.film = product;
        piece.canvas.ariaLabel = this.facts.products[product]?.name ?? null;
        [piece.from, piece.to, piece.draw] = this.drawing(piece.canvas);
        piece.stale = true;
        this.clock.wake();
      },
      watch: then => { piece.watch = then; },
    };
  }

  /** Shows the lines the film is made of, or the film again. */
  look(on: boolean): void { this.want = on ? 1 : 0; this.touch(); }

  touch(): void { for (const piece of this.all.values()) if (piece.seen) piece.stale = true; this.clock.wake(); }

  private go(piece: Piece, to: number): void {
    const lasts = Math.abs(to - piece.at) * BEAT * (piece.canvas.dataset.film ? Math.max(to, piece.at) > 1 ? this.tuned.become : this.tuned.arrive : this.tuned.dance);
    if (still.matches || !lasts) { piece.at = to; piece.going = undefined; piece.stale = true; piece.watch?.(to); }
    else piece.going = { from: piece.at, to, start: 0, lasts };
    this.clock.wake();
  }

  private tick(now: number, passed: number): boolean {
    let more = false;
    if (this.inside !== this.want) {
      const step = still.matches ? 1 : passed / LONG;
      this.inside = this.want ? Math.min(1, this.inside + step) : Math.max(0, this.inside - step);
      for (const piece of this.all.values()) piece.stale = true;
      more ||= this.inside !== this.want;
    }
    for (const piece of this.all.values()) {
      const { going } = piece;
      if (going) {
        going.start ||= now;
        const t = limit((now - going.start) / going.lasts);
        piece.at = going.from + (going.to - going.from) * t;
        piece.stale = true;
        piece.watch?.(piece.at);
        if (t < 1) more = true; else piece.going = undefined;
      }
      const { run } = piece;
      if (run) {
        run.start ||= now;
        const t = limit((now - run.start) / run.lasts);
        piece.drift = run.from + RUN * (1 - (1 - t) ** 3);
        piece.stale = true;
        if (t < 1) more = true; else piece.run = undefined;
      }
      if (piece.seen && piece.stale) more = this.paint(piece, passed) || more;
    }
    return more;
  }

  /** Answers whether the folds still have some way to go. */
  private paint(piece: Piece, passed: number): boolean {
    const { canvas, surface, way } = piece, box = canvas.getBoundingClientRect(), dots = Math.min(devicePixelRatio, 2) * this.clock.detail;
    const w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots);
    if (!w || !h) return piece.stale = false;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const going = way.to(still.matches ? 0 : (box.top + box.height / 2) / innerHeight, passed, 2);
    const flat = canvas.dataset.film === 'strip', size = flat ? canvas.clientWidth : Math.min(canvas.clientWidth, canvas.clientHeight) * 0.92;
    surface.setTransform(1, 0, 0, 1, 0, 0);
    surface.clearRect(0, 0, w, h);
    surface.setTransform(dots, 0, 0, dots, 0, 0);
    // on a large piece the folds sit closer, or there would only be one or two to see
    const { travel, fold, ...look } = this.tuned, closer = flat ? 0.5 : size > 520 ? 0.66 : size > 300 ? 0.82 : 1;
    piece.draw(piece.at, {
      at: piece.at, x: canvas.clientWidth / 2, y: canvas.clientHeight / 2, size, inside: gentle(this.inside),
      drift: piece.drift - way.value! * travel, look: canvas.dataset.film ? { ...look, fold: fold * closer } : {},
    });
    return piece.stale = going;
  }
}
