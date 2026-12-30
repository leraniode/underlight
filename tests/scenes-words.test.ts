import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Page } from 'playwright';
import { KINDS, pages, open, rest, to, tall } from './scenes.ts';

/** The brightest film behind any words, from what is really on the screen: the page without its words. */
async function behind(page: Page): Promise<{ words: string; light: number }[]> {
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

describe('words and film', { concurrency: 2 }, () => {
  for (const [kind, viewport] of [...KINDS, ['small phone', { width: 360, height: 640 }], ['phone on its side', { width: 844, height: 390 }]] as const) test(`words never sit on the film, on a ${kind}`, async t => {
    await Promise.all(Object.values(pages).map(async html => {
      const page = await open(t, html, { viewport });
      await rest(page);
      const end = await tall(page), top = viewport.height;
      for (const y of [0, top * 0.12, top * 0.25, top * 0.4, top * 0.6, top * 0.8, end - top * 1.75, end - top * 1.4, end - top, end]) {
        await to(page, y);
        const on = (await behind(page)).filter(({ light }) => light > 30);
        assert.equal(on.length, 0, `scrolled to ${Math.round(y)} of ${end}: ${JSON.stringify(on)}`);
      }
    }));
  });

  for (const [kind, viewport] of KINDS) test(`a quick scroll never puts words on the film, not even for one frame, on a ${kind}`, async t => {
    const page = await open(t, pages.leraniode, { viewport });
    await rest(page);
    const end = await tall(page), top = viewport.height;
    for (const [from, y] of [[0, top * 0.12], [0, top * 0.2], [0, top * 0.3], [end - top * 0.5, end - top * 1.3]] as const) {
      await to(page, from);
      // the clock gets one frame after the jump, and no more
      await page.evaluate(y => {
        const w = window as unknown as { held?: typeof requestAnimationFrame }, ask = w.held = requestAnimationFrame;
        let left = 1;
        window.requestAnimationFrame = then => left-- > 0 ? ask(then) : 0;
        scrollTo({ top: y, behavior: 'instant' });
      }, y);
      await page.waitForTimeout(250);
      const on = (await behind(page)).filter(({ light }) => light > 30);
      assert.equal(on.length, 0, `from ${Math.round(from)} to ${Math.round(y)} of ${end}: ${JSON.stringify(on)}`);
      await page.evaluate(() => { window.requestAnimationFrame = (window as unknown as { held: typeof requestAnimationFrame }).held; });
      await page.reload();
      await rest(page);
    }
  });
});
