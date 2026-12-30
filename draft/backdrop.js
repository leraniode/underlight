/* Underlight: backdrop.
   The swash behind the opening and the ending of a page. It starts as the mark, opens into the corners,
   levels and leaves as you scroll, and at the end of the page it folds back into the mark. */
import { Swash } from './swash.js';
import MARK from '../brand/leraniode/outline.json' with { type: 'json' };
import { duet, gentle } from './film.js';
import { still } from './stage.js';
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a)*t, smooth = x => (x = lim(x))*x*(3 - 2*x);

export class Backdrop {
  constructor(canvas) {
    this.c = canvas; this.open = 1; this.t = 7; this.slow = 0; this.last = 0; this.head = null; this.foot = null; this.busy = false; [this.a, this.b] = duet('paragon');
    try { this.swash = new Swash(canvas, MARK, { smooth: true }); this.top = 1; } catch { this.swash = null; canvas.remove(); document.documentElement.classList.add('no-film'); }
    addEventListener('scroll', () => this.wake(), { passive: true }); addEventListener('resize', () => this.wake()); document.addEventListener('visibilitychange', () => document.hidden || this.wake());
  }
  /* head: the opening scene. foot: the ending, holding an element with data-mark where the mark should land */
  set(head, foot) { this.p = this.v = undefined; this.head = head; this.foot = foot; this.spot = foot?.querySelector('[data-mark]'); this.wake(); }
  /* the mark opens into the corners. clear: called once, when the film has left the middle and words can come in */
  begin(clear = () => {}) { if (!this.swash || still.matches || !this.head) { this.open = 1; this.wake(); clear(); return Promise.resolve(); } this.open = 0; this.t0 = 0; this.clear = clear; return new Promise(ok => { this.done = ok; this.wake(); }); }
  skip() { if (this.open < 1) { this.open = 1; this.free(); this.done?.(); this.done = null; this.wake(); } }
  free() { this.clear?.(); this.clear = null; }
  wake() { if (!this.busy && this.swash) { this.busy = true; requestAnimationFrame(t => this.tick(t)); } }
  tick(now) {
    this.busy = false; if (!this.swash) return; const W = document.documentElement.clientWidth, H = this.c.clientHeight || innerHeight, S = Math.min(W, H), dt = Math.min(50, now - (this.last || now)); let go = false, o = null;
    // follows the scroll softly, so a wheel's steps don't show in it
    const near = (k, want, far) => { const was = this[k]; if (was === undefined || still.matches || Math.abs(want - was) > far) this[k] = want; else this[k] += (want - was)*(1 - Math.exp(-(dt || 16)/120)); if (Math.abs(want - this[k]) < .0008) this[k] = want; else go = true; return this[k]; };
    if (this.head) { const r = this.head.getBoundingClientRect(), p = near('p', lim(-r.top/(r.height*.82)), 2);
      if (p < 1) { if (this.open < 1) { this.t0 ||= now; const e = (now - this.t0)/1000; this.form = lim(e/.5); this.open = lim((e - .5)/2.1); if (this.open > .70) this.free(); if (this.open >= 1) { this.done?.(); this.done = null; } }
        go = !still.matches && !document.hidden; o = { melt: this.open, form: this.open <= 0 ? this.form : 1, band: smooth(p*1.5), reach: mix(W > H ? .72 : .78, -.4, smooth((p - .16)/.84)), mark: { x: 0, y: 0, size: .42 } }; } }
    let formed = 0;
    if (!o && this.foot) { const r = this.foot.getBoundingClientRect(), all = r.height/H, v = near('v', lim((H - r.top)/H, 0, all), 3);   // how many screens of the ending are in view
      if (v > .75 || (still.matches && v > .02)) { const m = this.spot.getBoundingClientRect(), shut = still.matches ? 1 : smooth((v - 1.06)/(all - .06 - 1.06)); formed = lim((shut - .86)/.14); o = { melt: 1 - shut, form: 1, band: 0, reach: mix(-.4, W > H ? .72 : .62, smooth((v - .75)/.42)), mark: { x: (m.left + m.width/2 - W/2)/S, y: (H/2 - m.top - m.height/2)/S, size: m.height/S*1.12 } }; } }
    if (this.foot && this.formed !== formed) { this.formed = formed; this.foot.style.setProperty('--formed', formed.toFixed(3)); }
    if (!o) { this.c.style.visibility = 'hidden'; this.last = go ? now : 0; if (go) this.wake(); return; }
    this.t += still.matches ? 0 : dt*.00036; const t0 = performance.now(); this.c.style.visibility = ''; this.swash.scale = Math.min(devicePixelRatio || 1, Math.sqrt(2.2e6/(W*H)))*this.top;   // about two million dots, however large the screen
     this.swash.draw({ solid: true, time: this.t, a: this.a, b: this.b, side: 0, width: W, height: H, ...o });
    // an old machine gets a smaller drawing, not a slower page
    if (go && this.last) { this.slow = this.slow*.9 + (now - this.last)*.1; if (this.slow > 30 && this.top > .55) { this.top *= .8; this.slow = 17; } } this.last = now; this.cost = performance.now() - t0; if (go) this.wake(); else this.last = 0;
  }
}
