/* Underlight: look.
   Shows a heading the way its letters are drawn: the outline, every point on it, and the arms that bend it.
   look(el) keeps the real text in place and lays the drawing exactly over it. */
import { letters } from '../src/draw/index.ts';
let font; const NS = 'http://www.w3.org/2000/svg';
export const load = async url => font ??= await (await fetch(url)).json();
const mk = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

/* draws the overlay again for the width the heading has now. Answers with how many letters and points it holds */
export function draw(el) {
  if (!font) return; const text = el.querySelector('span'), old = el.querySelector('svg'), svg = mk('svg', { 'aria-hidden': 'true' }), box = el.getBoundingClientRect(), px = parseFloat(getComputedStyle(text).fontSize), z = px/font.em, r = document.createRange(), w = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), places = []; let said = '';
  // where the page has put each letter
  for (let n; (n = w.nextNode());) for (let i = 0; i < n.length; i++) { if (!font.glyphs[n.data[i]]) continue; r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); if (!b.width) continue; said += n.data[i]; places.push({ x: b.left - box.left, y: b.top - box.top + (b.height - (font.up + font.down)*z)/2 + font.up*z }); }
  const { outline, arms, on, off, letters: count, points } = letters(font, said).paths({ x: 0, y: 0, size: px, places });
  const line = mk('path', { d: outline }); if (el.dataset.ink !== undefined) { const id = 'ink' + Math.random().toString(36).slice(2, 7), g = mk('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: box.width, y2: box.height*.2 }), s = getComputedStyle(el); g.append(mk('stop', { offset: 0, 'stop-color': s.getPropertyValue('--a') }), mk('stop', { offset: 1, 'stop-color': s.getPropertyValue('--b') })); svg.append(g); line.style.stroke = `url(#${id})`; }
  svg.append(...(arms ? [mk('path', { d: arms, class: 'arm' })] : []), line, mk('path', { d: on, class: 'on', style: 'stroke:none' }), ...(arms ? [mk('path', { d: off, class: 'off' })] : [])); old ? old.replaceWith(svg) : el.append(svg); el.count = { letters: count, points }; return el.count;
}
/* a heading that arrives as its outline, then fills */
export function arrive(el, wait = 0, hold = 620) { el.classList.add('open'); draw(el); return new Promise(ok => setTimeout(() => { if (!document.documentElement.hasAttribute('data-inside')) el.classList.remove('open'); ok(); }, wait + hold)); }
