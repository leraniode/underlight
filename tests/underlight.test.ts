import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import type { Page } from 'playwright';
import { load } from '../src/brand/index.ts';
import { pitch } from '../pages/underlight/sound.ts';
import { root } from '../tools/files.ts';
import { pages, single } from '../tools/page.ts';
import { brandWith } from './helpers.ts';
import { behind, brand, counted, KINDS, open, PHONE, picture, rest, tall, to, into } from './scenes.ts';

const from = join(root, 'pages/underlight'), html = (await single(from))(readFileSync(join(from, 'index.html'), 'utf8'));
const slide = (page: Page, id: string, value: number) => page.locator(id).fill(String(value));

test('a note has the right pitch', () => {
  assert.equal(pitch('A4'), 440);
  assert.equal(Math.round(pitch('D2') * 100), 7342);
  assert.equal(Math.round(pitch('F#4') * 100), 36999);
});

describe('the page', { concurrency: 2 }, () => {
  for (const [kind, viewport] of KINDS) test(`on a ${kind} it rests, reads and fits`, async t => {
    const page = await open(t, html, { viewport });
    await rest(page);
    const end = await tall(page), top = viewport.height;
    for (const y of [0, top * 0.25, top * 2, end * 0.45, end * 0.7, end - top * 1.4, end]) {
      await to(page, y);
      const before = await counted(page);
      await page.waitForTimeout(300);
      assert.deepEqual(await counted(page), before, `it draws at ${Math.round(y)}`);
      if (y < top || y > end - top * 2) assert.deepEqual((await behind(page)).filter(({ light }) => light > 30), [], `words on the film at ${Math.round(y)}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'it scrolls sideways');
    }
  });

  test('the crown knows where you are, also in a scene without a title', async t => {
    const page = await open(t, html);
    await rest(page);
    const where = () => page.evaluate(() => document.querySelector('.crown')!.classList.contains('in') && document.querySelector('.where')!.textContent);
    assert.equal(await where(), false);
    await into(page, '.duets');
    assert.equal(await where(), 'Colour');
    await into(page, '[data-under]');
    assert.equal(await where(), 'Sounds');
    await to(page, await tall(page));
    assert.equal(await where(), false);
  });

  test('a slider changes all film, and the file it gives is a brand that loads', async t => {
    const page = await open(t, html, { steady: true });
    await rest(page);
    await into(page, '.marks canvas');
    const mark = await picture(page, '.marks canvas'), saving = () => page.locator('#t-save').isVisible();
    assert.equal(await saving(), false);
    await slide(page, '#t-fold', 22);
    await slide(page, '#t-become', 6.5);
    assert.equal(await page.locator('#t-changes').textContent(), `fold: ${brand.look.fold} → 22\nbecome: ${brand.pace.become} → 6.5`);
    await into(page, '.marks canvas');
    assert.notEqual(await picture(page, '.marks canvas'), mark, 'a mark elsewhere stayed as it was');
    const dir = brandWith(t, 'film.json', () => {});
    writeFileSync(join(dir, 'film.json'), await page.locator('#t-file').inputValue());
    const { look, pace } = load(dir);
    assert.deepEqual([look, pace], [{ ...brand.look, fold: 22 }, { ...brand.pace, become: 6.5 }]);
    // leaving to propose the change and coming back keeps them
    await page.reload();
    assert.equal(await page.locator('#t-fold').inputValue(), '22');
    await page.locator('#t-reset').click();
    assert.equal(await saving(), false);
    await into(page, '.marks canvas');
    assert.equal(await picture(page, '.marks canvas'), mark, 'starting again does not bring back what was there');
  });

  test('a sign turns into its mark by hand, by itself, and for every product', async t => {
    const page = await open(t, html, { steady: true }), film = '#tune canvas', hand = () => page.locator('#t-hand').inputValue();
    await rest(page);
    await into(page, film);
    assert.equal(await hand(), '1');
    const mark = await picture(page, film);
    await slide(page, '#t-hand', 0.3);
    await into(page, film);
    assert.notEqual(await picture(page, film), mark);
    await page.locator('#t-play').click();
    await rest(page);
    assert.equal(await hand(), '1');
    const seen = new Set<string>();
    for (const id of ['onix', 'leritos']) {
      await page.locator(`[data-pick=${id}]`).click();
      await rest(page);
      seen.add(await picture(page, film));
      assert.equal(await page.locator(film).getAttribute('aria-label'), brand.products[id]!.name);
    }
    assert.equal(seen.size, 2);
  });

  test('every move plays, and ends as it was', async t => {
    const page = await open(t, html, { steady: true });
    await rest(page);
    for (const move of ['dance', 'arrive', 'become']) {
      const canvas = `li:has([data-play=${move}]) canvas`;
      await into(page, canvas);
      const end = await picture(page, canvas);
      await page.locator(`[data-play=${move}]`).click();
      await page.waitForTimeout(500);
      assert.notEqual(await picture(page, canvas), end, `${move} does nothing`);
      await rest(page);
      assert.equal(await picture(page, canvas), end, `${move} ends somewhere else`);
    }
    await page.locator('[data-play=look]').click();
    assert.ok(await page.evaluate(() => document.querySelector('#moving h2')!.classList.contains('open')));
    await page.locator('[data-play=unfold]').click();
    await page.waitForFunction(() => document.documentElement.classList.contains('opening'));
    await page.waitForFunction(() => !document.documentElement.classList.contains('opening'));
    assert.equal(await page.evaluate(() => scrollY), 0);
  });

  test('a duet plays its two notes, and its folds run while they ring', async t => {
    const page = await open(t, html, { steady: true });
    await page.evaluate(() => {
      const w = window as unknown as { heard: number[] }, Own = OscillatorNode;
      w.heard = [];
      window.OscillatorNode = class extends Own { constructor(air: BaseAudioContext, how?: OscillatorOptions) { super(air, how); w.heard.push(Math.round(how!.frequency! * 100)); } };
    });
    await rest(page);
    const strip = '.notes canvas[data-duet=ember]', heard = () => page.evaluate(() => (window as unknown as { heard: number[] }).heard.splice(0));
    await into(page, strip);
    const before = await picture(page, strip);
    await page.locator('.notes button:has([data-duet=ember])').click();
    await page.waitForTimeout(400);
    await rest(page);
    assert.notEqual(await picture(page, strip), before, 'the folds stood still');
    assert.deepEqual(await heard(), brand.duets.ember!.colours.map(tone => Math.round(pitch(brand.sound.note[tone.name]!) * 100)));
    await page.locator('[data-under]').click();
    await page.waitForTimeout(300);
    assert.deepEqual(await heard(), [...brand.sound.phrase, brand.sound.sign].map(note => Math.round(pitch(note) * 100)));
    assert.equal(await page.locator('#heard').textContent(), '');
  });

  test('it says what is in brand/', () => {
    for (const { hex } of Object.values(brand.tones)) assert.ok(html.includes(`data-copy="${hex}"`), hex);
    for (const move of brand.moves) assert.ok(html.includes(`${move.happens}.`), move.name);
    assert.equal(html.match(/<ul class="duets">[^]*?<\/ul>/)![0].match(/<li>/g)!.length, 9);
  });

  test('every control has a name', async t => {
    const page = await open(t, html, { reducedMotion: 'reduce', viewport: PHONE });
    const nameless = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, a, input, textarea')].filter(e => !(e.ariaLabel || e.textContent!.trim() || (e as HTMLInputElement).labels?.length)).map(e => e.outerHTML));
    assert.deepEqual(nameless, []);
  });
});

test('built, it loads nothing from anybody else', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-')), files: string[] = [];
  t.after(() => rmSync(dir, { recursive: true }));
  await pages(from, dir);
  const page = await open(t, '<p></p>');
  page.on('request', request => files.push(request.url()));
  page.on('requestfailed', request => files.push(`FAILED ${request.url()}`));
  await page.goto(`file://${dir}/index.html`);
  await page.evaluate(() => { for (const image of document.images) image.loading = 'eager'; });
  await page.waitForLoadState('networkidle');
  assert.ok(files.length > 8);
  assert.deepEqual(files.filter(url => !/^(file:\/\/\/|data:)/.test(url)), []);
});
