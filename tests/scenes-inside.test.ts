import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { KINDS, into, open, pages, picture, rest } from './scenes.ts';

describe('See inside', { concurrency: 2 }, () => {
  for (const [kind, viewport] of KINDS) test(`See inside changes everything, and what you read stays put, on a ${kind}`, async t => {
    const page = await open(t, pages.leraniode, { viewport }), see = page.getByRole('button', { name: 'See inside' });
    await rest(page);
    const shown = () => page.evaluate(() => ({ film: document.querySelector<HTMLCanvasElement>('.under')!.toDataURL(), notes: [...document.querySelectorAll<HTMLElement>('.note')].filter(n => n.offsetHeight).length }));
    const film = await shown();
    await see.click();
    await rest(page);
    const inside = await shown();
    assert.notEqual(inside.film, film.film);
    assert.equal(film.notes, 0);
    assert.equal(inside.notes, 2);
    assert.equal(await see.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('main :is(h1, h2, h3)')].every(h => h.querySelector('svg path.line'))), 'a heading without its lines');
    // every canvas shows its lines, and switching back brings the same film
    for (const canvas of ['canvas[data-film=onix]', 'canvas[data-move=dance]']) {
      await into(page, canvas);
      const heading = () => page.evaluate(() => [...document.querySelectorAll('main :is(h2, h3, canvas)')].map(e => e.getBoundingClientRect().top).filter(y => y > 0 && y < innerHeight));
      const lines = await picture(page, canvas), before = await heading();
      await see.click();
      await rest(page);
      assert.notEqual(await picture(page, canvas), lines, canvas);
      const now = await heading();
      assert.ok(before.some(y => now.some(z => Math.abs(y - z) < 1.5)), `it jumped: ${before} then ${now}`);
      await see.click();
      await rest(page);
    }
    await page.reload();
    assert.equal(await see.getAttribute('aria-pressed'), 'true', 'it is not remembered');
  });
});
