import assert from 'node:assert/strict';
import { test } from 'node:test';
import { into, open, pages, picture, rest, tall, to } from './scenes.ts';

test('each move ends finished', async t => {
  const page = await open(t, pages.leraniode);
  await rest(page);
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate(() => !document.documentElement.classList.contains('opening')), 'the opening never ended');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('h1 > span')!).opacity), '1', 'the ink never came');
  // arrive, become: the canvas ends as the mark, the same as one that never moved
  await into(page, 'canvas[data-film=lythin]');
  const moved = await picture(page, 'canvas[data-film=lythin]');
  await page.locator('button:has(canvas[data-film=lythin])').click();
  await rest(page);
  assert.notEqual(await picture(page, 'canvas[data-film=lythin]'), moved, 'pressing it changes nothing');
  await page.locator('button:has(canvas[data-film=lythin])').click();
  await rest(page);
  assert.equal(await picture(page, 'canvas[data-film=lythin]'), moved, 'it does not come back as it was');
  // say: exactly one line is readable wherever you stop
  const says = await page.evaluate(() => { const { top, height } = document.querySelector('.says')!.getBoundingClientRect(); return [top + scrollY, height - innerHeight] as const; });
  const read: string[] = [];
  for (const at of [0, 0.2, 0.31, 0.5, 0.69, 1, 0.1]) {
    await to(page, says[0] + says[1] * at);
    const lines = await page.evaluate(() => [...document.querySelectorAll('.hold > h2')].filter(e => getComputedStyle(e).opacity === '1').map(e => e.textContent));
    assert.equal(lines.length, 1, `at ${at}: ${lines}`);
    read.push(lines[0]!);
  }
  assert.equal(new Set(read).size, 3, 'not every line is said');
  // unfold: the page ends with the mark, the word and the tagline
  await to(page, await tall(page));
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.sign-off .word')!).opacity), '1');
});
