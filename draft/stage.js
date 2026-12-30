/* Underlight: stage.
   Puts pieces of film on a page and only draws when something has changed.
   The folds travel with the page and settle a moment after it, so nothing jumps on a wheel's steps. Then everything stops. */
import { gentle, LOOK } from '../src/brand/plain.ts';
import { film } from '../src/draw/index.ts';
export const still = matchMedia('(prefers-reduced-motion: reduce)');
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class Stage {
  /* products: the ones in the brand, by name */
  constructor(products) {
    Object.assign(this, { products, slots: new Set(), tune: { ...LOOK, travel: 1 }, inside: 0, want: 0, ms: 0, busy: false, extra: new Set() });
    this.see = new IntersectionObserver(es => es.forEach(e => { const s = e.target.piece; if (!s) return; s.on = e.isIntersecting; if (s.on) { s.dirty = true; this.wake(); } if (e.intersectionRatio >= s.from) { s.onseen?.(s); s.onseen = null; } }), { threshold: [0, .35, .6, .9], rootMargin: '0px 0px -4% 0px' });
    this.fit = new ResizeObserver(es => es.forEach(e => { const s = e.target.piece; if (s) { this.size(s); this.wake(); } }));
    addEventListener('scroll', () => { for (const s of this.slots) if (s.on) s.dirty = true; this.wake(); }, { passive: true });
  }
  size(s) { const c = s.canvas, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth*d), h = Math.round(c.clientHeight*d); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } s.dirty = true; }
  /* id: a product. o: k, the start (0 the sign, 1 the mark). scale, x, y: how large and where, as parts of the canvas. bleed: [of the width, of the height, from the left] for film that runs off the right edge. onseen: once, when it is properly in view */
  add(canvas, id, o = {}) {
    const s = { canvas, ctx: canvas.getContext('2d'), id, film: film(this.products[id]), k: 0, scale: .92, x: .5, y: .5, from: .6, on: false, dirty: true, ...o };
    canvas.piece = s; this.slots.add(s); this.size(s); this.see.observe(canvas); this.fit.observe(canvas);
    s.to = (k, ms = 1800, curve = null) => new Promise(done => { s.go?.done?.(); if (still.matches || !ms) { s.k = k; s.go = null; s.dirty = true; this.wake(); done(); return; } s.go = { a: s.k, b: k, t: performance.now(), ms, curve, done }; this.wake(); });
    s.touch = () => { s.dirty = true; this.wake(); };
    return s;
  }
  drop(root) { for (const s of [...this.slots]) if (root.contains(s.canvas)) { this.see.unobserve(s.canvas); this.fit.unobserve(s.canvas); this.slots.delete(s); s.canvas.piece = null; } }
  look(on) { this.want = on ? 1 : 0; this.lookT = performance.now(); this.lookA = this.inside; for (const s of this.slots) s.dirty = true; this.wake(); }
  wake() { if (!this.busy) { this.busy = true; requestAnimationFrame(t => this.tick(t)); } }
  tick(now) {
    this.busy = false; let more = false;
    if (this.inside !== this.want) { const u = still.matches ? 1 : lim((now - this.lookT)/480); this.inside = u >= 1 ? this.want : this.lookA + (this.want - this.lookA)*gentle(u); for (const s of this.slots) s.dirty = true; more = this.inside !== this.want; }
    for (const s of this.slots) {
      if (s.go) { const u = lim((now - s.go.t)/s.go.ms); s.k = s.go.a + (s.go.b - s.go.a)*(s.go.curve ? s.go.curve(u) : u); s.dirty = true; if (u >= 1) { const d = s.go.done; s.go = null; d(); } else if (s.on) more = true; else more = more || true; }
      if (s.step) { if (s.step(now, s)) more = true; s.dirty = true; }
      if (s.on && s.canvas.width && (s.dirty || s.lag)) { this.follow(s, now); if (s.lag) more = true; this.paint(s); }
    }
    for (const f of this.extra) if (f(now)) more = true;
    this.last = more ? now : 0;
    if (more) this.wake();
  }
  /* where a piece is on the screen, followed softly */
  follow(s, now) { const r = s.canvas.getBoundingClientRect(), want = still.matches ? 0 : (r.top + r.height/2)/innerHeight, dt = this.last ? Math.min(60, now - this.last) : 16; if (s.way === undefined || still.matches || Math.abs(want - s.way) > 2) s.way = want; else s.way += (want - s.way)*(1 - Math.exp(-dt/170)); s.lag = Math.abs(want - s.way) > .0012; if (!s.lag) s.way = want; }
  paint(s) {
    const t0 = performance.now(), { canvas: c, ctx } = s, W = c.width, H = c.height, big = s.bleed, z = big ? Math.min(W*big[0], H*big[1]) : Math.min(W, H)*s.scale, X = big ? W*big[2] + z*.45 : W*s.x, css = z/Math.min(devicePixelRatio || 1, 2), way = s.way || 0;
    ctx.clearRect(0, 0, W, H); s.film.draw(ctx, { at: s.k, x: X, y: H*s.y, size: z, drift: (s.drift || 0) - way*.55*this.tune.travel, inside: this.inside*(s.shut ? 0 : 1), look: { ...this.tune, fold: this.tune.fold*(css > 520 ? .66 : css > 300 ? .82 : 1) } });
    s.dirty = false; this.ms = performance.now() - t0; s.onpaint?.(s, this.ms);
  }
}
