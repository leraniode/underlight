/* Underlight: film.
   One line of film that starts as a sign people already type and becomes a product's mark.

     const film = new Film();                         // one for the whole page
     const imnetia = piece(signs.imnetia);            // the two shapes, ready to bend
     film.draw(imnetia, k, { width, height, x, y, size, a, b })   // k: 0 the sign, 1 the mark
     context.drawImage(film.canvas, 0, 0)

   The sign and the mark are the same strips. A strip is a line with two edges; between the two shapes
   only its direction, its length and its edges change, so it bends and nothing is swapped. */

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a)*t;
/* the gentle curve, cubic-bezier(0.5, 0, 0.2, 1): for anything big, or going far */
export const gentle = x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, t = x; for (let i = 0; i < 18; i++) { const u = 1 - t; 3*u*u*t*.5 + 3*u*t*t*.2 + t*t*t < x ? a = t : b = t; t = (a + b)/2; } const u = 1 - t; return 3*u*t*t + t*t*t; };
/* the brand curve, cubic-bezier(0.2, 0.8, 0.2, 1): for small things arriving */
export const quick = x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, t = x; for (let i = 0; i < 18; i++) { const u = 1 - t; 3*u*u*t*.2 + 3*u*t*t*.2 + t*t*t < x ? a = t : b = t; t = (a + b)/2; } const u = 1 - t; return 3*u*u*t*.8 + 3*u*t*t + t*t*t; };

/* the numbers that can be tuned. Lengths are on the marks' own 96 grid */
export const TUNE = {
  fold: 54,        // how far apart the folds are
  lean: .28,       // how much a fold leans across the strip
  wave: .50,       // how unevenly they are spaced
  shade: .12,      // how dark the film is just before the next fold
  light: .40,      // how bright the edge of a fold is
  bend: .10,       // how much the line sways while it is on its way
};

/* a strip as directions, a length, a middle, and four numbers for its edges at every point */
function shape(s) {
  const P = s.p, n = P.length - 1, th = new Float64Array(n), e = new Float64Array((n + 1)*4), L = P.map((p, i) => i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), len = L.reduce((a, b) => a + b);
  for (let i = 0; i < n; i++) { let a = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]); if (i) { while (a - th[i - 1] > Math.PI) a -= 2*Math.PI; while (a - th[i - 1] < -Math.PI) a += 2*Math.PI; } th[i] = a; }
  P.forEach((p, i) => { const q = s.k === 'free' ? p.slice(2) : s.k === 'edges' ? [0, p[2], 0, p[3]] : [0, -p[2]/2, 0, p[2]/2]; for (let j = 0; j < 4; j++) e[i*4 + j] = q[j]; });
  // the same edges, evened out: what a strip wears on its way, so a corner in one shape never frays while it opens
  const soft = new Float64Array(e.length), R = Math.max(3, Math.round(n*.07)); for (let j = 0; j < 4; j++) for (let i = 0; i <= n; i++) { const r = Math.min(R, i, n - i); let q = 0, w = 0; for (let d = -r; d <= r; d++) { const m = i + d, g = 1 + Math.cos(Math.PI*d/(r + 1)); q += g*e[m*4 + j]; w += g; } soft[i*4 + j] = q/w; }
  return { n, th, e, soft, len, c: s.c, m: [0, 1].map(k => P.reduce((a, p) => a + p[k], 0)/(n + 1)) };
}
/* two shapes of one strip, turned so that getting from one to the other takes the least bending */
function pair(a, b) { const A = shape(a), B = shape(b); if (A.len < .5 && B.len >= .5) A.th = B.th; else if (B.len < .5) B.th = A.th; else { const d = A.th.reduce((s, t, i) => s + t - B.th[i], 0)/A.n, k = Math.round(d/(2*Math.PI)); if (k) B.th = B.th.map(t => t + k*2*Math.PI); } return [A, B]; }

/* sign: the shapes, from signs.json. set: how this product moves, from films.json.
   when: the part of the journey each strip travels in. phase: where the folds start. order: which strip is drawn first.
   into: a dot that is taken in: which strip takes it, and how far along that strip */
export function piece(sign, set = {}) {
  const S = sign.states, w = set.when || [], steps = Math.max(1, S.length - 1), strips = S[0].map((_, i) => ({ i, when: w[i] || [0, 1], over: i ? 0 : sign.over || 0, into: set.into?.[i], steps: S.length > 1 ? Array.from({ length: steps }, (_, j) => pair(S[j][i], S[j + 1][i])) : [pair(S[0][i], S[0][i])] }));
  return { duet: sign.duet, sign: sign.sign, mark: S.length > 1, phase: set.phase || 0, strips: sign.order ? sign.order.map(i => strips[i]) : strips };
}
/* where every point of a strip is, k of the way from the sign to the mark */
function bend(strip, k, sway) {
  const [a, b] = strip.when, w = lim((k - a)/(b - a)), u = (strip.steps.length > 1 ? w : gentle(w))*strip.steps.length, j = Math.min(strip.steps.length - 1, Math.floor(u)), t = strip.steps.length > 1 ? gentle(u - j) : u - j, [A, B] = strip.steps[j], n = A.n, len = mix(A.len, B.len, t), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), E = new Float64Array((n + 1)*4), sw = sway*Math.sin(Math.PI*t);
  let mx = 0, my = 0; for (let i = 0; i < n; i++) { const d = mix(A.th[i], B.th[i], t) + sw*Math.sin(i/n*7); X[i + 1] = X[i] + Math.cos(d)*len/n; Y[i + 1] = Y[i] + Math.sin(d)*len/n; mx += X[i + 1]; my += Y[i + 1]; }
  mx = mix(A.m[0], B.m[0], t) - mx/(n + 1); my = mix(A.m[1], B.m[1], t) - my/(n + 1); for (let i = 0; i <= n; i++) { X[i] += mx; Y[i] += my; } const ease = v => { v = lim(v/.16); return v*v*(3 - 2*v); }, qa = ease(t), qb = ease(1 - t); for (let i = 0; i < E.length; i++) E[i] = mix(mix(A.e[i], A.soft[i], qa), mix(B.e[i], B.soft[i], qb), t);
  return { n, X, Y, E, c: [0, 1].map(j => { const o = j*n*4, half = Math.hypot(E[o + 2] - E[o], E[o + 3] - E[o + 1])/2, own = mix(A.c[j], B.c[j], t); return mix(own, 1, ease(t)*ease(1 - t))*(1 - lim((half - 10)/5)) + own*lim((half - 10)/5)*(1 - lim((half - 17)/8)); }), len, t: (u >= strip.steps.length ? 1 : t) };
}

const VERT = `#version 300 es
in vec2 aP; in vec3 aM; uniform vec2 uRes; out vec3 m;
void main(){ m = aM; vec2 q = aP/uRes*2. - 1.; gl_Position = vec4(q.x, -q.y, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 m; out vec4 o;
uniform vec3 uA, uB; uniform float uT, uLean, uWave, uShade, uLight, uIn, uAll, uWire; uniform vec2 uOver;
void main(){
  float s = m.x, v = m.y, px = fwidth(v)*1.1; vec3 tn = mix(uA, uB, clamp(m.z, 0., 1.));
  // the folds: a bright edge, then the film turns away from the light until the next one
  float f = s + uWave*sin(s*.65 + v*.5) + .10*sin(s*1.54 - v*.9 + 1.) + v*uLean - uT, w = max(fwidth(f), 1e-5), u = fract(f), n = floor(f), deep = uShade*(.7 + fract(sin(n*12.9)*43758.5));
  float L = mix(1.06, deep, pow(smoothstep(0., 1., u), .72)), edge = smoothstep(1. - 1.6*w, 1., u); L = mix(L, 1.06, edge);
  float tip = uOver.x > .7 ? 1. - smoothstep(.04, min(.36, uOver.x*.2), min(s + .04, uOver.x - s)) : 0.; L = mix(L, .74, tip*.85);   // a fold never breaks right at a tip
  float hi = (exp(-u*u*420.)*uLight*(1. - edge) + edge*uLight)*(1. - tip); vec3 c = mix(tn*min(L, 1.), vec3(1.), hi*.62); c *= mix(.80, 1., smoothstep(1., .55, abs(v)));
  float a = smoothstep(1., 1. - px, abs(v));
  if (uOver.y > 0.) a *= 1. - smoothstep(uOver.x - uOver.y, uOver.x, s);   // a line that closes on itself: its end melts into its start
  // seen inside: the same strip as the lines it is drawn with
  if (uIn > 0.) {
    float g1 = abs(fract(s*uWire + .5) - .5)/max(fwidth(s*uWire), 1e-5), g2 = abs(fract((v + 1.)*2. + .5) - .5)/max(fwidth(v*2.), 1e-5);
    float ln = max(1. - smoothstep(.4, 1.3, g1), (1. - smoothstep(.4, 1.3, g2))*step(px*.5, 1.)), rim = smoothstep(1. - px*2.2, 1. - px*.8, abs(v)), mid = 1. - smoothstep(.6, 1.6, abs(v)/max(fwidth(v), 1e-5));
    float la = clamp(ln*.42 + rim + mid*.9, 0., 1.); vec4 wire = vec4(mix(tn, vec3(1.), .18)*la + tn*.05, la + .05)*a;
    o = mix(vec4(c*a, a), wire, uIn)*uAll; return;
  }
  o = vec4(c*a, a)*uAll;
}`;
const CAP = 10, ACROSS = 10;
export class Film {
  constructor(canvas = document.createElement('canvas')) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) throw new Error('This browser has no WebGL2.');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); gl.useProgram(p);
    this.u = Object.fromEntries(['uRes', 'uA', 'uB', 'uT', 'uLean', 'uWave', 'uShade', 'uLight', 'uIn', 'uAll', 'uWire', 'uOver'].map(n => [n, gl.getUniformLocation(p, n)]));
    this.where = [['aP', 2, 0], ['aM', 3, 8]].map(([n, q, o]) => { const a = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(a); return [a, q, o]; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); this.made = new Map();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.rows = 0;
  }
  clear(width, height) { const { gl, canvas: c } = this; if (c.width < width || c.height < height) { c.width = Math.max(c.width, width); c.height = Math.max(c.height, height); } this.w = width; this.h = height; gl.viewport(0, c.height - height, width, height); gl.uniform2f(this.u.uRes, width, height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  /* x, y: where the middle of the 96 grid lands, in pixels. size: how large that grid is. tones: one pair of colours for each strip, instead of the duet.
     inside: 1 shows the lines the strip is drawn with. all: how much of it is there.
   act(strip, which): a motion of its own on top of the bend, made with the ones in ways.js. now: any number that changes when the act does */
  draw(pc, k, { x, y, size, a, b, tones, drift = 0, inside = 0, all = 1, tune = TUNE, act = null, now: when = 0 }) {
    const { gl, u } = this; gl.uniform1f(u.uLean, tune.lean); gl.uniform1f(u.uWave, tune.wave); gl.uniform1f(u.uShade, tune.shade); gl.uniform1f(u.uLight, tune.light); gl.uniform1f(u.uIn, inside); gl.uniform1f(u.uAll, all); gl.uniform1f(u.uWire, tune.fold/3);
    // a shape is only worked out again when it has changed. Scrolling moves the folds, not the shape
    const key = [k, x, y, size, tune.bend, tune.fold, when].join(); let made = this.made.get(pc); if (!made || made.key !== key) { const now = pc.strips.map(st => bend(st, k, tune.bend)); pc.strips.forEach((st, i) => { if (!st.into) return; const S = now[i], [q, w] = st.into, T = now[pc.strips.findIndex(o => o.i === q)], e = Math.round(w*T.n), m = st.steps[0][0].m, dx = mix(m[0], T.X[e], S.t) - S.X[S.n >> 1], dy = mix(m[1], T.Y[e], S.t) - S.Y[S.n >> 1]; for (let j = 0; j <= S.n; j++) { S.X[j] += dx; S.Y[j] += dy; } }); if (act) now.forEach((S, i) => act(S, pc.strips[i].i, i)); made = { key, strips: pc.strips.map((st, i) => this.shape(st, now[i], x, y, size, tune, made?.strips[i]?.buffer)) }; this.made.set(pc, made); }
    made.strips.forEach((m, i) => { if (!m.rows) return; const q = pc.strips[i].i, [ca, cb] = tones?.[q] || [a, b]; gl.uniform3f(u.uA, ...ca); gl.uniform3f(u.uB, ...cb); gl.uniform1f(u.uT, drift + pc.phase + q*.37); gl.uniform2f(u.uOver, m.run/tune.fold, m.over/tune.fold); gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); this.point(); gl.drawElements(gl.TRIANGLES, (m.rows - 1)*ACROSS*6, gl.UNSIGNED_SHORT, 0); });
  }
  point() { const { gl } = this; for (const [n, q, o] of this.where) gl.vertexAttribPointer(n, q, gl.FLOAT, false, 20, o); }
  forget(pc) { this.made.get(pc)?.strips.forEach(m => m.buffer && this.gl.deleteBuffer(m.buffer)); this.made.delete(pc); }
  /* one strip as triangles: the frame along the line, then its two edges, smoothed, with round ends where it has them */
  shape(st, S, x, y, size, tune, buffer) {
    const { gl } = this, z = size/96, { n, X, Y, E } = S; let big = 0; for (let i = 0; i <= n; i++) big = Math.max(big, Math.hypot(E[i*4 + 2] - E[i*4], E[i*4 + 3] - E[i*4 + 1])); if (big*z < .4) return { rows: 0, buffer };
    const R = [], fr = i => { const p = Math.max(0, i - 1), r = Math.min(n, i + 1), dx = X[r] - X[p], dy = Y[r] - Y[p], d = Math.hypot(dx, dy); return d < 1e-6 ? null : [dx/d, dy/d]; }; let T = fr(Math.min(2, n)) || [1, 0];
    for (let i = 0; i <= n; i++) { T = fr(i) || T; const [tx, ty] = T, o = i*4; R.push([X[i], Y[i], X[i] + tx*E[o] - ty*E[o + 1], Y[i] + ty*E[o] + tx*E[o + 1], X[i] + tx*E[o + 2] - ty*E[o + 3], Y[i] + ty*E[o + 2] + tx*E[o + 3], tx, ty]); }
    const V = []; let run = S.from || 0; const row = (lx, ly, rx, ry, s) => { for (let j = 0; j <= ACROSS; j++) { const h = j/ACROSS, px = mix(lx, rx, h), py = mix(ly, ry, h); V.push(x + (px - 48)*z, y + (py - 48)*z, s/tune.fold, h*2 - 1, (px + py - 28)/136); } };
    const cap = (r, sg, amt, s0) => { const [cx, cy, lx, ly, rx, ry, tx, ty] = r, w = Math.hypot(rx - lx, ry - ly)/2; if (amt < .01 || w < .01) return; for (let i = 1; i <= CAP; i++) { const g = (sg < 0 ? CAP + 1 - i : i)/CAP*Math.PI/2, f = Math.sin(g)*w*amt*sg, c = Math.max(Math.cos(g), .0001); row(cx + (lx - cx)*c + tx*f, cy + (ly - cy)*c + ty*f, cx + (rx - cx)*c + tx*f, cy + (ry - cy)*c + ty*f, s0 + f); } };
    cap(R[0], -1, S.c[0], run);
    const cr = (a0, b0, c0, d0, t) => .5*(2*b0 + (c0 - a0)*t + (2*a0 - 5*b0 + 4*c0 - d0)*t*t + (3*b0 - a0 - 3*c0 + d0)*t*t*t), step = size > 300 ? 2 : 1;
    for (let i = 0; i <= n; i++) { const r = R[i]; if (i) run += Math.hypot(r[0] - R[i - 1][0], r[1] - R[i - 1][1]); row(r[2], r[3], r[4], r[5], run); if (i < n) for (let h = 1; h < step; h++) { const p = R[Math.max(0, i - 1)], r1 = R[i + 1], r2 = R[Math.min(n, i + 2)], t = h/step, g = j => cr(p[j], r[j], r1[j], r2[j], t); row(g(2), g(3), g(4), g(5), run + t*Math.hypot(r1[0] - r[0], r1[1] - r[1])); } }
    cap(R[n], 1, S.c[1], run);
    const rows = V.length/5/(ACROSS + 1); if (rows > this.rows) { this.rows = rows; const I = []; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < ACROSS; j++) { const q0 = i*(ACROSS + 1) + j, q1 = q0 + ACROSS + 1; I.push(q0, q1, q0 + 1, q0 + 1, q1, q1 + 1); } gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); }
    buffer ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); return { rows, run, buffer, over: st.over ? lim((S.t - .9)*10)*st.over*.92 : st.left ? lim((.1 - S.t)*10)*st.left*.92 : 0 };
  }
}
/* the duets, as the numbers a drawing needs. From leraniode/glitter */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)/255);
export const TONES = { cyan: '#1ba09a', blue: '#0c9ac3', indigo: '#4d85fd', violet: '#a861f2', pink: '#e33bb3', red: '#f04254', amber: '#eb8842', olive: '#f6c344', moss: '#b2cc35', green: '#24a65a' };
export const DUETS = { paragon: ['violet', 'pink'], nocturne: ['indigo', 'violet'], current: ['blue', 'indigo'], tide: ['cyan', 'blue'], glade: ['green', 'cyan'], moor: ['moss', 'olive'], grove: ['olive', 'amber'], kiln: ['amber', 'red'], ember: ['red', 'pink'] };
export const duet = name => name === 'neutral' ? [rgb('#d8d6dc'), rgb('#9f9cab')] : DUETS[name].map(t => rgb(TONES[t]));
export { rgb };
