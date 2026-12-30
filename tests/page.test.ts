import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { chromium, type Page } from 'playwright';
import { load } from '../src/brand/index.ts';
import { page as built } from '../tools/draw.ts';

const names = Object.values(load().products).map(p => p.name);
const [html, browser] = await Promise.all([built(), chromium.launch()]);
after(() => browser.close());

const rest = (page: Page) => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 60)))));
const count = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.draws));
const pictures = (page: Page) => page.evaluate(() => [...document.querySelectorAll('canvas')].map(c => c.toDataURL()));
const to = (page: Page, at: number) => page.getByRole('slider').fill(String(at));

for (const [kind, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const)
  test(`one page shows all ten products at any number, on a ${kind}`, async t => {
    const page = await browser.newPage({ viewport: { width, height } }), wrong: string[] = [];
    t.after(() => page.close());
    page.on('pageerror', e => wrong.push(e.message));
    page.on('console', m => { if (m.type() === 'error') wrong.push(m.text()); });
    await page.setContent(html);
    // tall enough that nothing is out of view
    await page.setViewportSize({ width, height: await page.evaluate(() => document.body.scrollHeight) });
    await rest(page);

    for (const name of names) assert.ok(await page.getByRole('img', { name, exact: true }).isVisible(), name);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'it scrolls sideways');

    await to(page, 0.3);
    await rest(page);
    const first = await pictures(page), drawn = await count(page);
    await rest(page);
    assert.equal(await count(page), drawn, 'it draws when nothing changed');

    await to(page, 0.8);
    await rest(page);
    const other = await pictures(page);
    other.forEach((picture, i) => assert.notEqual(picture, first[i], `drawing ${i} did not change`));

    await to(page, 0.3);
    await rest(page);
    assert.deepEqual(await pictures(page), first, 'the same number gave another picture');

    await page.getByLabel('Being made').check();
    await page.getByLabel('See inside').check();
    await rest(page);
    assert.notDeepEqual((await pictures(page)).slice(0, 10), first.slice(0, 10));
    assert.deepEqual(wrong, []);
  });
