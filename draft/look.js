/* Underlight: look.
   Shows a heading the way its letters are drawn: the outline, every point on it, and the arms that bend it.
   look(el) keeps the real text in place and lays the drawing exactly over it. */
let font; const NS = 'http://www.w3.org/2000/svg';
export const load = async url => font ??= await (await fetch(url)).json();
const mk = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

/* one contour: where it starts, then lines [x, y] and curves [arm, arm, end] */
function contour(C, X, Y, z) {
  const P = C.map(s => s.map((v, i) => i%2 ? Y - v*z : X + v*z)), f = v => v.toFixed(2), on = [], off = []; let d = `M${f(P[0][0])} ${f(P[0][1])}`, arm = '', at = P[0]; on.push(at);
  for (const s of P.slice(1)) { if (s.length === 2) { d += `L${f(s[0])} ${f(s[1])}`; at = s; } else { d += `C${s.map(f).join(' ')}`; arm += `M${f(at[0])} ${f(at[1])}L${f(s[0])} ${f(s[1])}M${f(s[2])} ${f(s[3])}L${f(s[4])} ${f(s[5])}`; off.push([s[0], s[1]], [s[2], s[3]]); at = [s[4], s[5]]; } if (Math.hypot(at[0] - P[0][0], at[1] - P[0][1]) > .01) on.push(at); }
  return { d: d + 'Z', arm, on, off };
}
/* draws the overlay again for the width the heading has now. Answers with how many letters and points it holds */
export function draw(el) {
  if (!font) return; const text = el.querySelector('span'), old = el.querySelector('svg'), svg = mk('svg', { 'aria-hidden': 'true' }), box = el.getBoundingClientRect(), cs = getComputedStyle(text), px = parseFloat(cs.fontSize), z = px/font.em, r = document.createRange(); let letters = 0, points = 0, D = '', A = '', on = '', off = ''; const dot = px > 46 ? 2.1 : 1.35, arms = px >= 44, w = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) for (let i = 0; i < n.length; i++) { const g = font.glyphs[n.data[i]]; if (!g) continue; r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); if (!b.width) continue; const Y = b.top - box.top + (b.height - (font.up + font.down)*z)/2 + font.up*z, X = b.left - box.left; letters++;
    for (const C of g) { const c = contour(C, X, Y, z); D += c.d; A += c.arm; points += c.on.length + (arms ? c.off.length : 0); for (const p of c.on) on += `M${(p[0] - dot).toFixed(1)} ${(p[1] - dot).toFixed(1)}h${2*dot}v${2*dot}h${-2*dot}z`; for (const p of c.off) off += `M${(p[0] - dot).toFixed(1)} ${p[1].toFixed(1)}a${dot} ${dot} 0 1 0 ${2*dot} 0a${dot} ${dot} 0 1 0 ${-2*dot} 0`; } }
  const line = mk('path', { d: D }); if (el.dataset.ink !== undefined) { const id = 'ink' + Math.random().toString(36).slice(2, 7), g = mk('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: box.width, y2: box.height*.2 }), s = getComputedStyle(el); g.append(mk('stop', { offset: 0, 'stop-color': s.getPropertyValue('--a') }), mk('stop', { offset: 1, 'stop-color': s.getPropertyValue('--b') })); svg.append(g); line.style.stroke = `url(#${id})`; }
  svg.append(...(arms ? [mk('path', { d: A, class: 'arm' })] : []), line, mk('path', { d: on, class: 'on', style: 'stroke:none' }), ...(arms ? [mk('path', { d: off, class: 'off' })] : [])); old ? old.replaceWith(svg) : el.append(svg); el.count = { letters, points }; return el.count;
}
/* a heading that arrives as its outline, then fills */
export function arrive(el, wait = 0, hold = 620) { el.classList.add('open'); draw(el); return new Promise(ok => setTimeout(() => { if (!document.documentElement.hasAttribute('data-inside')) el.classList.remove('open'); ok(); }, wait + hold)); }
