/** The film on a page: every canvas with data-film, and the two ribbons of Dance. */
import { BEAT, gentle, LONG, LOOK } from '../brand/plain.ts';
import { dance, type Film, film, made } from '../draw/index.ts';
import { limit } from '../draw/numbers.ts';
import { type Clock, Follow } from './clock.ts';
import type { Facts } from './facts.ts';
import { once, still } from './seen.ts';

/** How long each part of the way takes, in beats. */
const LASTS = { arrive: 4, become: 5, dance: 8 } as const;
/** How far the folds travel while a piece crosses the screen, and how soon they follow. */
const TRAVEL = 0.55, SOON = 170;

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
  seen: boolean;
  stale: boolean;
}

export class Pieces {
  private readonly all = new Map<Element, Piece>();
  private readonly clock: Clock;
  private inside = 0;
  private want = 0;

  constructor(facts: Facts, clock: Clock) {
    this.clock = clock;
    clock.add((now, passed) => this.tick(now, passed));
    clock.onsmaller(() => this.touch());
    const seen = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) { const piece = this.all.get(target)!; piece.seen = isIntersecting; piece.stale = true; }
      clock.wake();
    });
    const sized = new ResizeObserver(entries => { for (const { target } of entries) this.all.get(target)!.stale = true; clock.wake(); });
    addEventListener('scroll', () => this.touch(), { passive: true });

    for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-film], canvas[data-move=dance]')) {
      const moves = canvas.dataset.move?.split(/\s+/) ?? [], shape = facts.products[canvas.dataset.film ?? ''], surface = canvas.getContext('2d')!;
      const [from, to, draw] = shape ? product() : ribbons();
      const piece: Piece = { canvas, surface, at: still.matches ? to : from, draw, way: new Follow(SOON), seen: false, stale: true };
      this.all.set(canvas, piece);
      seen.observe(canvas);
      sized.observe(canvas);
      if (from !== to) once(canvas, () => this.go(piece, to));
      const button = canvas.closest('button');
      if (button && to === 2) button.addEventListener('click', () => this.go(piece, (piece.going?.to ?? piece.at) > 1.5 ? 1 : 2));

      function product(): [number, number, Piece['draw']] {
        const first = made(shape!), then = film(shape!), arrives = moves.includes('arrive'), becomes = moves.includes('become');
        return [arrives ? 0 : becomes ? 1 : 2, arrives && !becomes ? 1 : 2, (at, to) => at < 1 ? first.draw(surface, { ...to, at }) : then.draw(surface, { ...to, at: at - 1 })];
      }
      function ribbons(): [number, number, Piece['draw']] {
        const both = dance(facts.leraniode);
        return [0, 1, (at, to) => both.draw(surface, { ...to, at })];
      }
    }
  }

  /** Shows the lines the film is made of, or the film again. */
  look(on: boolean): void { this.want = on ? 1 : 0; this.touch(); }

  touch(): void { for (const piece of this.all.values()) if (piece.seen) piece.stale = true; this.clock.wake(); }

  private go(piece: Piece, to: number): void {
    const lasts = Math.abs(to - piece.at) * BEAT * (piece.canvas.dataset.film ? to > 1 ? LASTS.become : LASTS.arrive : LASTS.dance);
    if (still.matches || !lasts) { piece.at = to; piece.going = undefined; piece.stale = true; }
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
        if (t < 1) more = true; else piece.going = undefined;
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
    const size = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.92;
    surface.setTransform(1, 0, 0, 1, 0, 0);
    surface.clearRect(0, 0, w, h);
    surface.setTransform(dots, 0, 0, dots, 0, 0);
    // on a large piece the folds sit closer, or there would only be one or two to see
    const fold = canvas.dataset.film && { fold: LOOK.fold * (size > 520 ? 0.66 : size > 300 ? 0.82 : 1) };
    piece.draw(piece.at, { at: piece.at, x: canvas.clientWidth / 2, y: canvas.clientHeight / 2, size, drift: -way.value! * TRAVEL, inside: gentle(this.inside), ...fold && { look: fold } });
    return piece.stale = going;
  }
}
