import { duet } from '../../src/brand/named.ts';
import type { Brand } from '../../src/brand/types.ts';
import { film, flat, grains, letters, made, type Surface, swash } from '../../src/draw/index.ts';

const brand = JSON.parse(document.querySelector('#brand')!.textContent!) as Brand;
const slider = document.querySelector<HTMLInputElement>('#at')!, said = document.querySelector('#said')!;
const form = document.querySelector<HTMLFormElement>('#controls')!, inside = document.querySelector<HTMLInputElement>('#inside')!;
const ways = form.elements.namedItem('way') as RadioNodeList;

type Draw = (surface: Surface, width: number, height: number, at: number) => void;
interface Slot { canvas: HTMLCanvasElement; surface: Surface; draw: Draw; seen: boolean; stale: boolean }
const slots = new Map<Element, Slot>();
let asked = false, draws = 0;

const wake = () => {
  if (asked) return;
  asked = true;
  requestAnimationFrame(() => {
    asked = false;
    for (const slot of slots.values()) if (slot.seen && slot.stale) paint(slot);
  });
};
const changed = () => {
  said.textContent = Number(slider.value).toFixed(2);
  inside.disabled = ways.value === 'flat';
  for (const slot of slots.values()) slot.stale = true;
  wake();
};
const seen = new IntersectionObserver(all => {
  for (const { target, isIntersecting } of all) slots.get(target)!.seen = isIntersecting;
  wake();
});
const sized = new ResizeObserver(all => {
  for (const { target } of all) slots.get(target)!.stale = true;
  wake();
});

function paint(slot: Slot): void {
  const { canvas, surface } = slot, dots = Math.min(devicePixelRatio, 2), width = canvas.clientWidth, height = canvas.clientHeight;
  slot.stale = false;
  if (!width || !height) return;
  const w = Math.round(width * dots), h = Math.round(height * dots);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  surface.setTransform(dots, 0, 0, dots, 0, 0);
  surface.clearRect(0, 0, width, height);
  slot.draw(surface, width, height, Number(slider.value));
  document.documentElement.dataset.draws = String(++draws);
}

function show(into: string, name: string, kind: string, draw: Draw): void {
  const figure = document.createElement('figure'), canvas = document.createElement('canvas'), caption = document.createElement('figcaption');
  figure.className = kind;
  canvas.role = 'img';
  canvas.ariaLabel = name;
  caption.textContent = name;
  figure.append(canvas, caption);
  document.querySelector(into)!.append(figure);
  slots.set(canvas, { canvas, surface: canvas.getContext('2d')!, draw, seen: false, stale: true });
  seen.observe(canvas);
  sized.observe(canvas);
}

for (const product of Object.values(brand.products)) {
  const drawings = { made: made(product), film: film(product), flat: flat(product) };
  show('#films', product.name, 'film', (surface, width, height, at) =>
    drawings[ways.value as keyof typeof drawings].draw(surface, { at, x: width / 2, y: height / 2, size: Math.min(width, height) * 0.92, inside: inside.checked ? 1 : 0 }));
}

const background = swash(brand.leraniode);
show('#others', 'The mark, opening into the swash', 'swash', (surface, width, height, at) => background.draw(surface, { at, width, height, reach: 0.78 }));

const STAGE = { width: 1000, height: 400 }, size = 170;
const words = (text: string, name: string) => {
  const { width, paths } = letters(brand.outlines, text), left = (STAGE.width - width * size) / 2;
  const path = new Path2D(paths({ x: left, y: 255, size }).outline);
  return { paint: (surface: Surface) => surface.fill(path), left, right: left + width * size, duet: duet(brand, name) };
};
const turning = grains(words('See inside', 'neutral'), words('Underlight', brand.leraniode.duet.name), STAGE);
show('#others', 'Words that become other words', 'grains', (surface, width, _, at) => turning.draw(surface, { at, x: 0, y: 0, width }));

const heading = letters(brand.outlines, 'Drawn once');
const { primary, secondary, page } = brand.neutrals;
show('#others', 'Letters, from outline to filled', 'letters', (surface, width, height, at) => {
  const size = width * 0.94 / heading.width;
  heading.draw(surface, { at, x: width * 0.03, y: (height + size * 0.7) / 2, size, ink: primary!.hex, arms: secondary!.hex, ground: page!.hex });
});

form.addEventListener('input', changed);
form.addEventListener('submit', event => event.preventDefault());
changed();
