import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { load } from '../src/brand/index.ts';
import type { Tests } from './browser.ts';
import type { Brand } from '../src/brand/index.ts';
import { root } from './helpers.ts';

// npm run pictures saves what is drawn now. Look at every picture that changed before you commit it.
const save = process.env.SAVE_PICTURES === '1';
const brand = load(), saved = join(root, 'tests/pictures'), actual = join(saved, 'actual');

const [bundle, browser] = await Promise.all([
  build({ entryPoints: [join(root, 'tests/browser.ts')], bundle: true, format: 'iife', write: false }),
  chromium.launch(),
]);
after(() => browser.close());
const page = await browser.newPage();
await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
await page.evaluate(b => { Object.assign(window, { brand: b }); }, brand);

/** One of the tests in browser.ts, on this brand. */
const see = async <N extends 'sheet' | 'twice' | 'truth' | 'holes' | 'moved'>(name: N, what: string) => {
  const seen: unknown = await page.evaluate(([n, w]): unknown => {
    const { tests, brand } = window as unknown as { tests: Tests; brand: Brand };
    return tests[n as N](brand, w!);
  }, [name, what]);
  return seen as Awaited<ReturnType<Tests[N]>>;
};
const url = (file: string) => `data:image/png;base64,${readFileSync(file, 'base64')}`;

for (const name of [...Object.keys(brand.products), 'swash', 'dance', 'canvas', 'strip', 'grains', 'letters']) {
  test(`${name} looks as it did`, async () => {
    const drawn = await see('sheet', name), file = join(saved, `${name}.png`), png = Buffer.from(drawn.split(',')[1]!, 'base64');
    if (save) return writeFileSync(file, png);
    assert.ok(existsSync(file), `There is no tests/pictures/${name}.png yet. Run npm run pictures, and look at it`);
    const apart = await page.evaluate(([a, b]) => (window as unknown as { tests: Tests }).tests.apart(a!, b!), [url(file), drawn]);
    if (apart > 0.001) {
      mkdirSync(actual, { recursive: true });
      writeFileSync(join(actual, `${name}.png`), png);
    }
    assert.ok(apart <= 0.001, `${(apart * 100).toFixed(2)}% of the picture changed. What it is now is in tests/pictures/actual/${name}.png`);
  });

  test(`${name} is the same twice, in any order`, async () => assert.ok(await see('twice', name)));
}

for (const name of Object.keys(brand.products))
  test(`${name}: the mark drawn from strips is mark.svg, to within 1%`, async () => {
    for (const [how, { missing, extra }] of Object.entries(await see('truth', name)))
      assert.ok(missing < 0.01 && extra < 0.01, `${how}: ${(missing * 100).toFixed(2)}% missing, ${(extra * 100).toFixed(2)}% too much`);
  });

for (const name of Object.keys(brand.products))
  test(`${name}: the flat shape is whole wherever the film is`, async () => {
    const { at, part } = await see('holes', name);
    assert.ok(part < 0.0005, `${(part * 100).toFixed(2)}% of it is missing at ${at}`);
  });

test('without WebGL every shape is still there', async t => {
  const bare = await browser.newPage();
  t.after(() => bare.close());
  await bare.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === 'webgl2' ? null : own.call(this, kind as '2d', ...rest as []);
    } as typeof own;
  });
  await bare.goto('about:blank');
  await bare.addScriptTag({ content: bundle.outputFiles[0]!.text });
  const cover = (on: typeof page) => on.evaluate(b => (window as unknown as { tests: Tests }).tests.covered(b), brand);
  const [should, is] = await Promise.all([cover(page), cover(bare)]);
  should.forEach((much, i) => assert.ok(is[i]! > much * 0.6 && is[i]! < much * 1.7, `piece ${i} covers ${is[i]}, and with WebGL ${much}`));
});

test('a surface may be moved and scaled', async () => assert.ok(await see('moved', 'leritos')));
