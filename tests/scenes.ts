/** What the tests of whole pages share. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after } from 'node:test';
import { type BrowserContextOptions, chromium, type Page } from 'playwright';
import { load } from '../src/brand/index.ts';
import { root } from '../tools/files.ts';
import { single } from '../tools/page.ts';

export const brand = load(), source = (name: string) => readFileSync(join(root, 'pages/scenes', name), 'utf8');
const [finish, browser] = await Promise.all([single(join(root, 'pages/scenes')), chromium.launch()]);
after(() => browser.close());
export const pages = { leraniode: finish(source('index.html')), leritos: finish(source('leritos.html')) };
export const PHONE = { width: 390, height: 844 }, DESKTOP = { width: 1440, height: 900 }, KINDS = [['phone', PHONE], ['desktop', DESKTOP]] as const;

/** A finished page in its own browser window. It counts every frame that is asked for, and every drawing. */
export async function open(t: { after: (f: () => unknown) => void }, html: string, { bare = false, steady = false, ...options }: BrowserContextOptions & { bare?: boolean; steady?: boolean } = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: PHONE, ...options }), page = await context.newPage();
  t.after(() => context.close());
  page.on('pageerror', e => { throw e; });
  await page.addInitScript(({ bare, steady }) => {
    const w = window as unknown as { frames: number; drawings: number; waiting: number };
    w.frames = w.drawings = w.waiting = 0;
    const ask = requestAnimationFrame, clear = CanvasRenderingContext2D.prototype.clearRect, own = HTMLCanvasElement.prototype.getContext;
    // steady: every frame is 33 ms after the last, so film isn't drawn smaller halfway through a test that compares pictures
    let real = 0, time = 1000;
    window.requestAnimationFrame = then => { w.frames++; w.waiting++; return ask(now => { w.waiting--; if (now !== real) { real = now; time += 33; } then(steady ? time : now); }); };
    // a timer may ask for a frame, so a page that waits for one isn't at rest
    const later = window.setTimeout.bind(window), stop = window.clearTimeout.bind(window), timers = new Set<number>();
    const over = (id: number) => { if (timers.delete(id)) w.waiting--; };
    window.setTimeout = ((then: () => void, ms?: number) => { const id = later(() => { over(id); then(); }, ms); timers.add(id); w.waiting++; return id; }) as typeof setTimeout;
    window.clearTimeout = id => { over(id as number); stop(id); };
    CanvasRenderingContext2D.prototype.clearRect = function (...a) { w.drawings++; clear.apply(this, a); };
    if (bare) HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === 'webgl2' ? null : own.call(this, kind as '2d', ...rest as []);
    } as typeof own;
  }, { bare, steady });
  // its own address, so it has a session to remember things in
  await page.route('https://page.test/', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('https://page.test/');
  return page;
}

export const counted = (page: Page) => page.evaluate(() => { const { frames, drawings } = window as unknown as { frames: number; drawings: number }; return { frames, drawings }; });
/** Waits until no frame and no timer is on its way, and no frame has been asked for since the last look. */
export async function rest(page: Page): Promise<void> {
  for (let last = -1, tries = 0; ; tries++) {
    const { frames } = await counted(page);
    if (frames === last && await page.evaluate(() => !(window as unknown as { waiting: number }).waiting)) return;
    assert.ok(tries < 120, 'the page never comes to rest');
    last = frames;
    await page.waitForTimeout(120);
  }
}
/** Scrolls, waits until the page has been told, and then until it's at rest. */
export async function to(page: Page, y: number): Promise<void> {
  await page.evaluate(y => new Promise<void>(done => {
    const before = scrollY;
    addEventListener('scroll', () => done(), { once: true });
    scrollTo({ top: y, behavior: 'instant' });
    if (scrollY === before) done();
  }), y);
  await rest(page);
}
export const tall = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
export const picture = (page: Page, canvas: string) => page.evaluate(q => document.querySelector<HTMLCanvasElement>(q)!.toDataURL(), canvas);
/** Scrolls until something is in the middle of the screen. */
export const into = async (page: Page, what: string) => to(page, await page.evaluate(q => { const { top, height } = document.querySelector(q)!.getBoundingClientRect(); return Math.max(0, scrollY + top + height / 2 - innerHeight / 2); }, what));

/** The brightest film behind any words, from what is really on the screen: the page without its words. */
export async function behind(page: Page): Promise<{ words: string; light: number }[]> {
  const boxes = await page.evaluate(() => {
    const all: { words: string; x: number; y: number; width: number; height: number }[] = [];
    for (const element of document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, p, .act), footer :is(h2, p)')) {
      const range = document.createRange();
      range.selectNodeContents(element);
      for (const box of range.getClientRects()) if (box.width > 2 && box.top > 80 && box.bottom < innerHeight) all.push({ words: element.textContent!.trim().slice(0, 30), x: box.x, y: box.y, width: box.width, height: box.height });
    }
    return all;
  });
  const hide = await page.addStyleTag({ content: 'main *, footer *, .crown, .rail { visibility: hidden !important }' });
  const shot = (await page.screenshot()).toString('base64');
  await hide.evaluate(e => (e as Element).remove());
  return page.evaluate(async ({ shot, boxes }) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), surface = canvas.getContext('2d')!;
    surface.drawImage(image, 0, 0);
    return boxes.map(({ words, x, y, width, height }) => {
      const { data } = surface.getImageData(Math.max(0, Math.round(x)), Math.round(y), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
      let light = 0;
      for (let i = 0; i < data.length; i += 4) light = Math.max(light, data[i]!, data[i + 1]!, data[i + 2]!);
      return { words, light };
    });
  }, { shot, boxes });
}
