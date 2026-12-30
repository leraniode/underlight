/* Underlight: ways. Each sign comes in by a motion of its own, and it always comes in where it stands.
   Nothing flies in from outside. What a motion does is what the sign is: a slash is struck, a pipe stands up, a prompt blinks.

     const w = way('lythin', SIGNS.lythin, films.lythin);
     film.draw(w.piece, w.k(p), { ..., act: w.act(p), now: p })    // p: 0 nothing yet, 1 the sign */
import { piece, gentle, quick } from './film.js';
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (x, a, b) => lim((x - a)/(b - a));
/* what can be done to a strip */
export const move = (S, dx, dy) => { for (let i = 0; i <= S.n; i++) { S.X[i] += dx; S.Y[i] += dy; } };
export const thin = (S, f) => { for (let i = 0; i < S.E.length; i++) S.E[i] *= f; };
export const spin = (S, a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i <= S.n; i++) { const x = S.X[i] - cx, y = S.Y[i] - cy; S.X[i] = cx + x*c - y*s; S.Y[i] = cy + x*s + y*c; } };
export const press = (S, fx, fy, cx, cy) => { for (let i = 0; i <= S.n; i++) { S.X[i] = cx + (S.X[i] - cx)*fx; S.Y[i] = cy + (S.Y[i] - cy)*fy; } };
/* only the part from a to b along it, both 0 to 1. A cut end is round, and tapers so it never looks chopped */
export const part = (S, a, b) => { if (a <= 0 && b >= 1) return; if (b - a < .002) { thin(S, 0); return; } const { n } = S, X = S.X.slice(), Y = S.Y.slice(), E = S.E.slice(), w = m => { const o = m*4; return Math.hypot(E[o + 2] - E[o], E[o + 3] - E[o + 1]); }; let long = 0; for (let i = 1; i <= n; i++) long += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  const at = (A, u, st, o) => { const i = Math.min(n - 1, Math.floor(u)), f = u - i; return A[i*st + o]*(1 - f) + A[(i + 1)*st + o]*f; }; for (let i = 0; i <= n; i++) { const q = i/n, u = (a + (b - a)*q)*n; S.X[i] = at(X, u, 1, 0); S.Y[i] = at(Y, u, 1, 0); for (let j = 0; j < 4; j++) S.E[i*4 + j] = at(E, u, 4, j); }
  // very short pieces are thinner, so a line starts as a point and ends as one
  const m = Math.round((a + b)/2*n), f = lim((b - a)*long/Math.max(1e-6, w(m)*.9)); if (f < 1) thin(S, .25 + .75*f); if (a > 0) S.c = [1, S.c[1]]; if (b < 1) S.c = [S.c[0], 1]; S.from = (S.from || 0) + a*long; };

const line = (x0, y0, x1, y1, w, n = 97) => ({ c: [1, 1], p: Array.from({ length: n }, (_, i) => [x0 + (x1 - x0)*i/(n - 1), y0 + (y1 - y0)*i/(n - 1), w]) });
/* before: other shapes the sign has first. act(S, strip, p): what each strip does on the way. bend: the part of p in which 'before' turns into the sign */
const WAYS = {
  // one upright line, drawn from its middle, that opens like a book
  lythin: { before: s => [line(48, 82.5, 48, 13.5, 8.8), line(48, 13.5, 48, 82.5, 8.8), s[2]], bend: [.36, 1], act: (S, i, p) => { const e = gentle(seg(p, 0, .42))/2; if (i < 2) part(S, .5 - e, .5 + e); } },
  // a line lying on the ground stands up on its end
  anemode: { act: (S, i, p) => { if (i) return; part(S, 0, 1); const e = gentle(seg(p, .30, 1)), d = gentle(seg(p, 0, .42)); spin(S, (1 - e)*Math.PI/2, 48, 86); move(S, (1 - e)*-38, 0); part(S, 1 - d, 1); } },
  // a point that wells up from nothing
  alolyte: { act: (S, i, p) => { thin(S, gentle(seg(p, 0, .8))); } },
  // typed: colon, slash, slash
  lysip: { act: (S, i, p) => { if (i > 1) thin(S, quick(seg(p, i === 2 ? 0 : .10, i === 2 ? .22 : .32))); else part(S, 0, gentle(seg(p, i ? .56 : .28, i ? 1 : .72))); } },
  // one round stroke, from the inside out
  loafini: { act: (S, i, p) => { if (i) part(S, 0, gentle(seg(p, 0, .5))); else part(S, 1 - gentle(seg(p, .30, 1)), 1); } },
  // a line grows out of the ground and curls over; the point lands last
  imnetia: { before: s => [line(48.2, -34, 48.2, 64, 11), s[1]], bend: [.14, .92], act: (S, i, p) => { if (i) thin(S, quick(seg(p, .72, 1))); else part(S, 1 - gentle(seg(p, 0, .8)), 1); } },
  // two lines run past each other, one from each end
  onix: { act: (S, i, p) => part(S, 0, gentle(seg(p, 0, 1))) },
  // four strokes, each starting where the last one is going
  wondertone: { act: (S, i, p) => { if (i < 4) part(S, 0, gentle(seg(p, i*.18, i*.18 + .46))); } },
  // a prompt opens, and its line blinks
  leritos: { act: (S, i, p) => { if (!i) { press(S, 1, gentle(seg(p, 0, .5)), 24, 48.5); part(S, .5 - gentle(seg(p, 0, .4))/2, .5 + gentle(seg(p, 0, .4))/2); } else if (!(p > .46 && p < .62 || p >= .78)) thin(S, 0); } },
};
export function way(id, sign, set = {}) { const W = WAYS[id] || { act: (S, i, p) => part(S, 0, gentle(p)) }, s = sign.states[0], pc = piece({ ...sign, over: 0, states: [W.before ? W.before(s) : s, s] }, { phase: set.phase });
  return { piece: pc, k: p => W.before ? seg(p, ...W.bend) : 1, act: p => p >= 1 ? null : (S, i) => W.act(S, i, p) }; }
