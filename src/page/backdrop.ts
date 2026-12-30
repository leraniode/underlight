/**
 * Unfold: the film behind the first and the last scene. It starts as the mark and opens into the corners, levels and
 * leaves as you scroll, and at the end of the page it folds back into the mark.
 */
import { BEAT, LONG } from '../brand/plain.ts';
import { canFold, type Swash, type SwashAt, swash } from '../draw/index.ts';
import { limit, mix, smooth } from '../draw/numbers.ts';
import type { Sheets } from '../brand/types.ts';
import { type Clock, Follow } from './clock.ts';
import type { Facts } from './facts.ts';
import { still } from './seen.ts';

/** In beats: how long the mark takes to be there, and to open. */
const FORMS = 1, OPENS = 5;
/** About how many dots it's drawn with, however large the screen is. */
const DOTS = 2.2e6;
/** How far into the screen the corners reach, and how much room that takes above and below the words, in short sides. */
const REACH = { wide: 0.72, tall: 0.78 }, ROOM = 0.7, SHRINK = 1.7;
/** How far the folds have drifted at the top of a page, and how much further in one screen of scrolling. */
const START = 7, TRAVEL = 0.5;

export class Backdrop {
  /** When the words may come in. */
  readonly opened: Promise<void>;
  private free: () => void = () => {};
  private readonly canvas = document.createElement('canvas');
  private readonly surface = this.canvas.getContext('2d')!;
  private readonly head = document.querySelector<HTMLElement>('.prelude[data-move=unfold]');
  private readonly foot = document.querySelector<HTMLElement>('.sign-off');
  private readonly lands = document.querySelector<HTMLElement>('.lands');
  private readonly first: Swash | undefined;
  private readonly last: Swash | undefined;
  private readonly clock: Clock;
  private readonly down = new Follow(120);
  private readonly up = new Follow(120);
  private readonly drift = new Follow(170);
  private started = 0;
  private open = 1;
  private form = 1;
  private inside = 0;
  private want = 0;
  private room = Infinity;
  /** Whether this page has an opening at all. */
  private opens = false;
  private drawn = '';

  constructor({ duet, leraniode }: Facts, clock: Clock) {
    this.clock = clock;
    this.opened = new Promise(done => { this.free = done; });
    const root = document.documentElement;
    if (!leraniode.sheet) { this.opening(false); return; }
    // the opening is the mark itself, so it is only Leraniode's, in its own duet. A product's page starts with the corners
    const own = duet.name === leraniode.duet.name;
    this.first = swash(leraniode as Sheets, duet);
    this.last = own ? this.first : swash(leraniode as Sheets);
    this.canvas.className = 'under';
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(this.canvas);
    this.opens = !!this.head && own && canFold();
    this.opening(root.classList.contains('opening') && this.opens && scrollY < 40);
    clock.add((now, passed) => this.tick(now, passed));
    addEventListener('scroll', () => { this.opening(false); clock.wake(); }, { passive: true });
    const desktop = matchMedia('(min-width: 900px)'), measure = () => {
      const words = this.head?.firstElementChild?.getBoundingClientRect(), all = this.head?.getBoundingClientRect();
      // on a desktop the words are in the middle, and the corners pass beside them
      if (words && all) this.room = desktop.matches ? Infinity : Math.min(words.top - all.top, all.bottom - words.bottom) / Math.min(innerWidth, innerHeight);
      clock.wake();
    };
    measure();
    void document.fonts.ready.then(measure);
    addEventListener('resize', measure);
    clock.onsmaller(() => { this.drawn = ''; });
    clock.wake();
  }

  look(on: boolean): void { this.want = on ? 1 : 0; this.clock.wake(); }

  /** Opens again, from the top of the page. */
  again(): void {
    const { classList } = document.documentElement;
    if (still.matches || !this.opens) { scrollTo({ top: 0 }); return; }
    scrollTo({ top: 0, behavior: 'smooth' });
    const begin = () => {
      if (scrollY > 1) { setTimeout(begin, 50); return; }
      // the last scroll event has to be over, or it would end the opening
      requestAnimationFrame(() => requestAnimationFrame(() => { classList.add('opening'); this.started = 0; this.opening(true); this.clock.wake(); }));
    };
    begin();
  }

  private opening(on: boolean): void {
    this.open = on ? 0 : 1;
    if (on) { this.form = 0; return; }
    this.form = 1;
    this.words();
  }

  private words(): void {
    document.documentElement.classList.remove('opening');
    try { sessionStorage.setItem('underlight-open', '1'); } catch { /* then it opens again next time */ }
    this.free();
  }

  private tick(now: number, passed: number): boolean {
    const W = document.documentElement.clientWidth, H = this.canvas.clientHeight || innerHeight, short = Math.min(W, H), wide = W > H;
    let more = false;
    if (this.inside !== this.want) {
      this.inside = still.matches ? this.want : this.want ? Math.min(1, this.inside + passed / LONG) : Math.max(0, this.inside - passed / LONG);
      more = this.inside !== this.want;
    }
    const rest = still.matches ? 0 : Infinity;
    if (this.drift.to(still.matches ? START : START + scrollY / innerHeight * TRAVEL, passed, rest || 0.001)) more = true;

    let to: Partial<SwashAt> & { at: number } | undefined, which = this.first;
    if (this.head) {
      const box = this.head.getBoundingClientRect();
      const gone = limit(-box.top / (box.height * 0.82));
      // words move at once, so the film gives way at once. It only comes back softly
      if (gone > (this.down.value ?? 0)) this.down.jump(gone);
      if (this.down.to(gone, passed, rest || 0.001)) more = true;
      const p = this.down.value!;
      if (p < 1) {
        if (this.open < 1) {
          this.started ||= now;
          const beats = (now - this.started) / BEAT;
          this.form = limit(beats / FORMS);
          this.open = limit((beats - FORMS) / OPENS);
          // the film has left the middle
          if (this.open > 0.7) this.words();
          more ||= this.open < 1;
        }
        // it leaves at least as fast as the words rise, so they never pass over it
        to = { at: this.open, form: this.form, band: smooth(p * 2), reach: mix((wide ? REACH.wide : REACH.tall) - Math.max(0, ROOM - this.room) * SHRINK, -0.4, limit(p / 0.45)), mark: { x: 0, y: 0, size: 0.42 } };
      }
    }
    if (!to && this.foot && canFold()) {
      const box = this.foot.getBoundingClientRect(), all = box.height / H;
      const come = limit((H - box.top) / H, 0, all);
      if (come < (this.up.value ?? 0)) this.up.jump(come);
      if (this.up.to(come, passed, rest || 0.001)) more = true;
      const v = this.up.value!; // how many screens of the ending are in view
      let formed = 0;
      if (v > (still.matches ? 0.02 : 0.75)) {
        const spot = this.lands!.getBoundingClientRect(), shut = still.matches ? 1 : smooth((v - 1.06) / (all - 0.06 - 1.06));
        formed = limit((shut - 0.86) / 0.14);
        which = this.last;
        to = {
          at: 1 - shut, reach: mix(-0.4, wide ? 0.72 : 0.62, smooth((v - 0.75) / 0.42)),
          mark: { x: (spot.left + spot.width / 2 - W / 2) / short, y: (H / 2 - spot.top - spot.height / 2) / short, size: spot.height / short * 1.12 },
        };
      }
      this.foot.style.setProperty('--formed', formed.toFixed(3));
    }

    this.canvas.style.visibility = to ? '' : 'hidden';
    if (!to) return more;
    const dots = Math.min(devicePixelRatio, 2, Math.sqrt(DOTS / (W * H))) * this.clock.detail, width = Math.round(W * dots), height = Math.round(H * dots);
    const how: SwashAt = { ...to, drift: this.drift.value!, inside: this.inside, width, height }, key = JSON.stringify([how, which === this.first]);
    if (key === this.drawn) return more;
    this.drawn = key;
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
    this.surface.clearRect(0, 0, width, height);
    which!.draw(this.surface, how);
    return more;
  }
}
