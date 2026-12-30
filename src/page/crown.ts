/** The crown says where you are, the rail marks it, and on a phone the crown opens into every page. */
import { limit, mix, smooth } from '../draw/numbers.ts';

const root = document.documentElement;

export function crown(): void {
  const bar = document.querySelector<HTMLElement>('.crown')!, where = bar.querySelector<HTMLElement>('.where')!;
  const scenes = [...document.querySelectorAll<HTMLElement>('.scene')], prelude = document.querySelector<HTMLElement>('.prelude'), ending = document.querySelector<HTMLElement>('.sign-off');
  const named = scenes.filter(scene => scene.dataset.title), film = prelude?.dataset.move === 'unfold', words = prelude?.firstElementChild as HTMLElement | null;
  const rail = named.length > 2 ? makeRail(named) : undefined;
  let here: HTMLElement | undefined;

  const place = () => {
    const line = innerHeight * 0.42, on = scenes.findLast(scene => scene.getBoundingClientRect().top <= line);
    // a scene without a title is part of the one before it. The first and the last scene are nobody's part
    const now = on?.matches('.prelude, .endcap') ? on : named.findLast(scene => scene.getBoundingClientRect().top <= line);
    const top = prelude?.offsetHeight ?? 0, end = ending ? ending.getBoundingClientRect().top / innerHeight : 1;
    // on the film the name goes white. The dark behind the crown comes once the film has left, and goes again at the ending
    bar.classList.toggle('film', film && scrollY < top * 0.5 || end < 0.06);
    const shade = film ? smooth((scrollY / top - 0.56) / 0.26) : smooth(scrollY / 160);
    bar.style.setProperty('--shade', (shade * smooth((end + 0.08) / 0.24)).toFixed(3));
    rail?.style.setProperty('--shade', (smooth((scrollY / innerHeight - 0.4) / 0.3) * smooth(end / 0.4)).toFixed(3));
    if (film && words) {
      // until then the words thin out themselves, line by line, as they pass under it
      const y = Math.round(bar.offsetHeight - words.getBoundingClientRect().top);
      words.style.maskImage = y > -72 && !root.hasAttribute('data-inside') ? `linear-gradient(transparent ${y - 34}px, #0003 ${y - 4}px, #000b ${y + 34}px, #000 ${y + 64}px)` : '';
      root.style.setProperty('--lift', `${mix(0, 180, limit(scrollY / 200)).toFixed(0)}px`);
    }
    if (now === here) return;
    here = now;
    const title = now?.dataset.title ?? '';
    if (title) where.textContent = title;
    bar.classList.toggle('in', !!title);
    for (const link of rail?.children ?? []) link.toggleAttribute('aria-current', (link as HTMLAnchorElement).hash.slice(1) === now?.id);
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  place();
  pages(bar);
}

function makeRail(scenes: HTMLElement[]): HTMLElement {
  const rail = document.createElement('nav');
  rail.className = 'rail';
  rail.ariaLabel = 'On this page';
  rail.append(...scenes.map(scene => {
    const link = document.createElement('a'), name = document.createElement('span');
    scene.id ||= scene.dataset.title!.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
    link.href = `#${scene.id}`;
    name.textContent = scene.dataset.title!;
    link.append(name);
    return link;
  }));
  document.querySelector('.crown')!.after(rail);
  return rail;
}

/** The links are one list: a row in the crown on a desktop, and the whole screen on a phone. */
function pages(bar: HTMLElement): void {
  const more = bar.querySelector<HTMLButtonElement>('.more'), list = bar.querySelector<HTMLElement>('.pages');
  if (!more || !list) return;
  const rest = [...document.body.children].filter(element => element !== bar) as HTMLElement[];
  const open = (on: boolean) => {
    root.classList.toggle('menu', on);
    more.ariaExpanded = String(on);
    more.ariaLabel = on ? 'Close' : 'All pages';
    for (const element of rest) element.inert = on;
    if (on) list.querySelector('a')?.focus({ preventScroll: true });
  };
  more.addEventListener('click', () => open(!root.classList.contains('menu')));
  list.addEventListener('click', event => { if ((event.target as Element).closest('a')) open(false); });
  addEventListener('keydown', event => { if (event.key === 'Escape' && root.classList.contains('menu')) { open(false); more.focus(); } });
  matchMedia('(min-width: 900px)').addEventListener('change', () => open(false));
}
