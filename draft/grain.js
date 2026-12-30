/* a shape comes apart into fine grains that drift like silk and settle as another shape. pure: grains(g, S, k) is one moment */
const lim = x => Math.min(1, Math.max(0, x)), smo = x => { x = lim(x); return x*x*(3 - 2*x); };
const rnd = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
const HEX = [[168, 97, 242], [227, 59, 179]];
/* every point of a shape on an even grid, so that side by side they look solid. paint(g) fills it on a 1600 by 900 stage */
export function sift(paint, want = 8000) {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 900; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; paint(g); const d = g.getImageData(0, 0, 1600, 900).data;
  let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) area++;
  const step = Math.sqrt(area/want), P = []; for (let y = step/2; y < 900; y += step) for (let x = step/2; x < 1600; x += step) if (d[(Math.floor(y)*1600 + Math.floor(x))*4 + 3] > 127) P.push([x, y]); P.step = step; return P;
}
/* pair two shapes by colour: the violet end stays violet, the pink end stays pink. ax, bx: how far along the duet a point is, 0 to 1 */
export function pair(P, Q, ax, bx, seed = 7) {
  const r = rnd(seed), n = Math.max(P.length, Q.length), rank = (A, f) => { const o = A.map(p => [f(p) + (r() - .5)*.16, p]).sort((a, b) => a[0] - b[0]); return i => o[Math.min(o.length - 1, Math.floor(i/n*o.length))][1]; }, a = rank(P, ax), b = rank(Q, bx), G = [];
  for (let i = 0; i < n; i++) { const p = a(i), q = b(i), u = r(); G.push([p[0], p[1], q[0], q[1], lim(ax(p)), lim(bx(q)), u, r()]); } G.p = P.step; G.q = Q.step; return G;
}
/* k 0: the first shape. k 1: the second. order: which end goes first (1 the pink end, -1 the violet end). stir: how far they stray */
export function grains(g, G, k, { order = 1, stir = 1, spread = .42, tone = null, grey = 0, hex = HEX, from = 9, to = -9 } = {}) {
  const N = 20, SG = Array.from({ length: 9 }, () => new Path2D()), B = Array.from({ length: N }, () => new Path2D());
  for (const [x0, y0, x1, y1, c0, c1, u, v] of G) {
    const lead = (order > 0 ? 1 - c0 : c0)*.78 + u*.22, t = lim((k - lead*spread)/(1 - spread)); if ((t <= 0 && c0 > from) || (t >= 1 && c1 < to)) continue; /* the solid shape is already there */ const e = .6*smo(t) + .4*(1 - Math.pow(1 - t, 3)), air = Math.pow(Math.sin(Math.PI*Math.pow(t, .8)), 1.15)*stir;
    let x = x0 + (x1 - x0)*e, y = y0 + (y1 - y0)*e;
    if (air > .001) { // the drift: neighbours move together, so they fold like cloth instead of scattering
      const s = x0*.0075 + t*2.4, w = y0*.0105 - t*1.7; x += air*(70*Math.sin(w*1.3 + s*.6) + 34*Math.sin(w*2.7 - s) + (v - .5)*26); y += air*(120*Math.sin(s*1.25 + w*.4) + 48*Math.sin(s*2.6 + w*1.4) - 24 + (u - .5)*30); }
    const size = (G.p + (G.q - G.p)*e + 1.1*(1 - Math.min(1, air*4)) + .5)*(1 - .42*Math.min(1, air)); const w = grey && y0 < grey ? smo(t*1.5) : 1; (w < 1 ? SG[Math.floor(w*8.99)] : B[Math.min(N - 1, Math.floor((c0 + (c1 - c0)*e)*N))]).rect(x - size/2, y - size/2, size, size); }
  if (grey) SG.forEach((p, i) => { const h = i/9; g.fillStyle = `rgb(${[159, 156, 171].map((q, j) => Math.round(q + ((HEX[0][j] + HEX[1][j])/2 - q)*h))})`; g.fill(p); });
  B.forEach((p, i) => { const h = i/(N - 1); g.fillStyle = tone || `rgb(${hex[0].map((q, j) => Math.round(q + (hex[1][j] - q)*h))})`; g.fill(p); });
}
/* where the solid shape may still stand while its grains leave, and where the next one may already stand while they arrive.
   left(k): solid from here to the pink end. come(k): solid from the violet end to here. Both 0 to 1 along the duet, for order -1 */
export function fronts(G, spread, bx) {
  const n = 200, go = new Float32Array(n + 1).fill(9), sit = new Float32Array(n + 1);
  for (const [x0, y0, x1, y1, c0, c1, u] of G) { const lead = c0*.78 + u*.22, i = Math.floor(c0*n), j = Math.floor(c1*n); go[i] = Math.min(go[i], lead*spread); sit[j] = Math.max(sit[j], lead*spread + 1 - spread); }
  for (let i = n - 1; i >= 0; i--) go[i] = Math.min(go[i], go[i + 1]); for (let i = 1; i <= n; i++) sit[i] = Math.max(sit[i], sit[i - 1]);
  return { left: k => { let i = 0; while (i <= n && go[i] <= k) i++; return i > n ? 2 : i ? i/n : -1; }, come: k => { let i = 0; while (i <= n && sit[i] <= k) i++; return i > n ? 2 : i > 1 ? (i - 1)/n : -1; } };
}
