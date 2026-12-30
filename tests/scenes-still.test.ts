import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { pages, KINDS, open, counted, rest, to, tall } from './scenes.ts';

describe('rest', { concurrency: 2 }, () => {
  for (const [kind, viewport] of KINDS) test(`nothing draws once you stop scrolling, anywhere, on a ${kind}`, async t => { await Promise.all(Object.entries(pages).map(async ([name, html]) => {
    const page = await open(t, html, { viewport });
    await rest(page);
    assert.ok((await counted(page)).drawings > 0, 'it never drew');
    const end = await tall(page);
    for (const at of [0, 0.1, 0.35, 0.6, 0.85, 1]) {
      await to(page, end * at);
      const before = await counted(page);
      await page.waitForTimeout(400);
      assert.deepEqual(await counted(page), before, `${name}, at ${at} of the page`);
      assert.ok(await page.evaluate(() => { scrollTo(200, scrollY); return scrollX === 0 && document.documentElement.scrollWidth <= innerWidth; }), 'it scrolls sideways');
    }
  })); });
});
