import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { dress } from '../src/page/dress.ts';
import { root, script, styles } from '../tools/files.ts';
import { brand, source, pages, DESKTOP, KINDS, open, rest, to, tall, picture, into } from './scenes.ts';

test('the outline lies exactly on the letters', async t => {
  const page = await open(t, pages.leraniode, { viewport: DESKTOP });
  await rest(page);
  await page.waitForTimeout(900);
  const box = await page.evaluate(() => { const { x, y, width, height } = document.querySelector('h1')!.getBoundingClientRect(); return { x, y, width, height }; });
  await page.addStyleTag({ content: '.under { display: none } * { transition: none !important }' });
  const inked = (await page.screenshot({ clip: box })).toString('base64');
  await page.getByRole('button', { name: 'See inside' }).click();
  await page.addStyleTag({ content: '.look .line { fill: var(--primary); stroke: none } .look path:not(.line) { display: none }' });
  const now = await page.evaluate(() => { const { x, y, width, height } = document.querySelector('h1')!.getBoundingClientRect(); return { x, y, width, height }; });
  const traced = (await page.screenshot({ clip: now })).toString('base64');
  const off = await page.evaluate(async both => {
    const [a, b] = await Promise.all(both.map(async shot => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), surface = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      surface.drawImage(image, 0, 0);
      return surface.getImageData(0, 0, image.width, image.height).data;
    }));
    let ink = 0, wrong = 0;
    for (let i = 0; i < a!.length; i += 4) { if (a![i]! > 120) ink++; if (Math.abs(a![i]! - b![i]!) > 120) wrong++; }
    return wrong / ink;
  }, [inked, traced]);
  assert.ok(off < 0.05, `${(off * 100).toFixed(1)}% of the letters is somewhere else`);
});

test('less motion: everything is there, finished and still', async t => {
  await Promise.all(Object.values(pages).map(async html => {
    const page = await open(t, html, { reducedMotion: 'reduce' });
    await rest(page);
    const words = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, p:not(.note)), footer :is(p, .word)')].filter(e => !e.offsetHeight || !e.checkVisibility({ opacityProperty: true })).map(e => e.textContent));
    assert.deepEqual(words, []);
    // a canvas is drawn once when it comes into view, and scrolling past it changes nothing
    await into(page, 'canvas[data-film]');
    const first = await picture(page, 'canvas[data-film]');
    await page.evaluate(() => scrollBy(0, 60));
    await rest(page);
    assert.equal(await picture(page, 'canvas[data-film]'), first);
  }));
});

test('without WebGL there are pictures, and every word stays', async t => {
  const page = await open(t, pages.leraniode, { bare: true });
  await rest(page);
  const drawn = (canvas: string) => page.evaluate(q => { const c = document.querySelector<HTMLCanvasElement>(q)!, { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); return data.filter((v, i) => i % 4 === 3 && v > 60).length / (c.width * c.height); }, canvas);
  assert.ok(await drawn('.under') > 0.05, 'no film behind the first scene');
  await into(page, 'canvas[data-film=imnetia]');
  assert.ok(await drawn('canvas[data-film=imnetia]') > 0.03);
  await to(page, await tall(page));
  assert.ok(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.sign-off :is(img, .word, p)')].every(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))));
});

test('without a script the page reads from top to bottom', async t => {
  const page = await open(t, pages.leraniode, { javaScriptEnabled: false });
  for (const words of ['Tools you can see inside.', 'What they do.', 'Why they did it.', 'Where they stop.', 'deliberate edge of software']) assert.ok(await page.getByText(words).first().isVisible(), words);
  assert.ok(await page.getByRole('link', { name: 'Leritos', exact: true }).isVisible(), 'its pages are out of reach');
  assert.equal(await page.getByRole('button', { name: 'See inside' }).count(), 0, 'a switch that does nothing');
});

for (const [kind, viewport] of KINDS) test(`by keyboard, on a ${kind}`, async t => {
  const page = await open(t, pages.leraniode, { viewport, reducedMotion: 'reduce' });
  await rest(page);
  const next = async () => {
    await page.keyboard.press('Tab');
    return page.evaluate(() => { const e = document.activeElement as HTMLElement, { width, height } = e.getBoundingClientRect(); return { name: (e.ariaLabel ?? e.textContent!).trim(), seen: width > 0 && height > 0 && getComputedStyle(e).outlineStyle !== 'none' }; });
  };
  const order = [];
  for (let i = 0; i < (kind === 'phone' ? 6 : 7); i++) order.push(await next());
  assert.ok(order.every(one => one.seen), `no ring on ${order.find(one => !one.seen)?.name}`);
  assert.deepEqual(order.map(one => one.name), ['Skip to the content', 'Leraniode, home', ...kind === 'phone' ? ['See inside', 'All pages'] : ['Moves', 'Leritos', 'See inside'], ...kind === 'phone' ? ['See the moves', "A product's page"] : ['Become', 'Say']]);
  if (kind === 'desktop') return;
  const more = page.getByRole('button', { name: 'All pages' });
  await more.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement!.textContent), 'Moves');
  assert.ok(await page.evaluate(() => document.querySelector('main')!.inert), 'the page behind can still be reached');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'more');
  assert.ok(!await page.evaluate(() => document.querySelector('main')!.inert));
});

test('all words can be read against the dark', async t => {
  const page = await open(t, pages.leritos, { reducedMotion: 'reduce' });
  const weak = await page.evaluate(() => {
    const surface = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const light = (colour: string) => {
      surface.fillStyle = colour; surface.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...surface.getImageData(0, 0, 1, 1).data].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    return [...document.querySelectorAll<HTMLElement>('main *, footer *, .crown *')].flatMap(e => {
      const { color, backgroundColor } = getComputedStyle(e);
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue!.trim()) || color === 'rgba(0, 0, 0, 0)') return [];
      const [a, b] = [light(color), light(backgroundColor === 'rgba(0, 0, 0, 0)' ? '#020202' : backgroundColor)], ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return ratio < 4.5 ? [`${e.textContent}: ${ratio.toFixed(2)}`] : [];
    });
  });
  assert.deepEqual(weak, []);
});

test('a page with the swash and one product is under 100 KB, without its fonts', async () => {
  const parts = await Promise.all([dress(source('leritos.html'), brand), script(join(root, 'src/page/main.ts')), styles(brand, file => `fonts/${file}`)]);
  const size = parts.reduce((all, part) => all + gzipSync(part).length, 0);
  assert.ok(size < 100_000, `${size} bytes`);
});

test('the pages in the repo are only HTML', () => {
  for (const name of ['index.html', 'leritos.html']) assert.doesNotMatch(source(name), /<script|<link|\bstyle=|#[0-9a-f]{3,8}\b(?!")/i, name);
});
