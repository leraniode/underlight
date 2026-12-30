import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { load } from '../src/brand/index.ts';
import { check } from '../tools/check.ts';
import { make, write } from '../tools/make.ts';
import { root } from './helpers.ts';

const brand = load(), browser = await chromium.launch();
after(() => browser.close());

const wrong = join(import.meta.dirname, 'wrong');
/** What is said about one of the folders in tests/wrong. Only `missing` is about files that aren't there. */
const said = async (folder: string) => (await check(browser, brand, join(wrong, folder)))
  .filter(({ found }) => folder === 'missing' || found !== 'nothing')
  .map(({ file, found, expected }) => `${file}: found ${found}, expected ${expected}`);

for (const [rule, folder, says] of [
  ["a colour that isn't in the product's duet", 'colour', ["lythin/lythin-sticker.svg: found #f04254 (red), expected a colour of Lythin's duet, glade: #24a65a (green) or #1ba09a (cyan)"]],
  ["a colour that isn't in the brand", 'shade', ["readme/line.html: found #2a2733, expected a colour from brand/colour.json"]],
  ['a picture in the wrong duet', 'picture', ["lythin/lythin-header.png: found 100% of its colour near red, expected Lythin's duet, glade: #24a65a (green) or #1ba09a (cyan)"]],
  ['a retired font', 'font', ['page.html: found the font Nunito, expected Leraniode Word, Sora, IBM Plex Sans or Martian Mono', 'page.html: found the font Maple Mono, expected Leraniode Word, Sora, IBM Plex Sans or Martian Mono']],
  ["text that isn't outlined", 'text', ['badge.svg: found the text "read the docs", expected outlines, so it looks the same without the font']],
  ['words too faint to read', 'faint', ['page.html: found "Hard to read" at 3.7 to 1, expected 4.5 to 1 or better']],
  ['words on something bright', 'film', ['page.html: found "Words that run on to something bright" at 1.2 to 1, expected 4.5 to 1 or better']],
  ['a mark that was redrawn', 'shape', ['lythin/svg/lythin-mark.svg: found another shape, expected the one in brand/products/lythin/mark.svg']],
  ['a mark that was stretched by a little', 'stretched', ['lythin/svg/lythin-mark-white.svg: found another shape, expected the one in brand/products/lythin/mark.svg']],
  ['a mark that ends on a different shape than its file', 'ending', ['lythin/svg/lythin-mark-animated.svg: found another shape at the end, expected the one in brand/products/lythin/mark.svg']],
  ['a mark that never ends', 'endless', ['lythin/svg/lythin-mark-animated.svg: found a movement that never ends, expected it to end on the mark']],
  ['a mark that falls apart at 16 px', 'small', ['lythin/svg/lythin-mark.svg: found another shape, expected the one in brand/products/lythin/mark.svg', 'lythin/svg/lythin-mark.svg: found that 60% of its shape is lost at 16 px, expected 50% at most, or a small version of the mark']],
  ['a link to a file that is gone', 'link', ["README.md: found a link to old/mark.svg, expected a file that's there"]],
] as const) test(`it finds ${rule}`, async () => assert.deepEqual(await said(folder), says));

test('it finds every file that is missing', async () => {
  const says = await said('missing');
  assert.ok(says.includes('lythin/svg/lythin-mark-white.svg: found nothing, expected a file, which the kit makes'));
  assert.ok(says.includes('wondertone/svg/wondertone-mark-small.svg: found nothing, expected a file, which the kit makes'));
  assert.ok(says.includes('social/github/lythin-1280x640.png: found nothing, expected a file, which the kit makes'));
  assert.ok(!says.some(line => line.startsWith('lythin/svg/lythin-mark.svg') || line.startsWith('lythin/svg/lythin-mark-small')));
});

test("a file that's right is left alone, and so is a folder without products", async t => {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const put = (file: string, text: string) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text); };
  assert.deepEqual(await check(browser, brand, dir), []);
  // Leraniode's duet may be beside a product's, where Leraniode is named. A tone may be mixed with the other one, with light and with the ground
  put('lythin/card.svg', '<svg xmlns="http://www.w3.org/2000/svg"><title>Lythin, by Leraniode</title><path fill="#a861f2"/><path fill="#20a37a"/><path fill="#66c18c"/><path fill="#13542e"/></svg>');
  put('lythin/no.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#a861f2"/></svg>');
  put('a%20page.md', '[a file with a space](<lythin/card.svg> "words") and [a site](https://leraniode.org) and <img src="lythin/no.svg?raw=true">');
  assert.deepEqual((await check(browser, brand, dir)).map(({ file }) => file), ['lythin/no.svg']);
});

test('the command says what it found and fails, also in the words GitHub reads', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-'));
  t.after(() => rmSync(dir, { recursive: true }));
  cpSync(join(wrong, 'colour'), dir, { recursive: true });
  const run = promisify(execFile);
  await assert.rejects(run('node', ['tools/check.ts', dir], { cwd: root, env: { ...process.env, GITHUB_ACTIONS: 'true' } }), (error: { code: number; stdout: string }) => {
    assert.equal(error.code, 1);
    assert.match(error.stdout, /^lythin\/lythin-sticker\.svg\n  found +#f04254 \(red\)\n  expected +a colour of Lythin's duet, glade/m);
    assert.match(error.stdout, /^::error file=lythin\/lythin-sticker\.svg::Found #f04254 \(red\)/m);
    return true;
  });
  rmSync(join(dir, 'lythin'), { recursive: true });
  assert.match((await run('node', ['tools/check.ts', dir], { cwd: root })).stdout, /Nothing wrong/);
});

test('the set the kit makes has nothing wrong with it', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-'));
  t.after(() => rmSync(dir, { recursive: true }));
  write(await make(browser, brand, 'wondertone'), join(dir, 'wondertone'));
  assert.deepEqual((await check(browser, brand, dir)).filter(({ found }) => found !== 'nothing'), []);
});
