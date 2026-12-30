import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { KINDS, pages, open, rest, to, tall, behind } from './scenes.ts';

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
