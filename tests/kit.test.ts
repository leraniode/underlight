import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { chromium } from 'playwright';
import { load } from '../src/brand/index.ts';
import type { Brand } from '../src/brand/index.ts';
import { RECIPES } from '../src/kit/recipes.ts';
import { make, stamp, write } from '../tools/make.ts';
import { root } from './helpers.ts';

// one browser draws one thing at a time, so three of them are sooner done
const brand = load(), browsers = await Promise.all([0, 1, 2].map(() => chromium.launch())), browser = browsers[0]!, page = await browser.newPage();
after(() => Promise.all(browsers.map(b => b.close())));

// every set once, for all the tests below
const ids = Object.keys(brand.products), sets = new Map<string, Map<string, Buffer>>(), waiting = [...ids];
await Promise.all(browsers.map(async browser => { for (let id; (id = waiting.shift());) sets.set(id, await make(browser, brand, id)); }));
const file = (id: string, name: string) => sets.get(id)!.get(name)!;
const url = (data: Buffer, kind: string) => `data:image/${kind};base64,${data.toString('base64')}`;

/** How different two pictures are, from 0 to 1, over `ground` and `width` wide. */
const apart = (a: string, b: string, width = 800): Promise<number> => page.evaluate(async ([urls, width, ground]) => {
  const [p, q] = await Promise.all(urls.map(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const s = document.createElement('canvas').getContext('2d')!, height = Math.round(width * image.height / image.width);
    s.canvas.width = width;
    s.canvas.height = height;
    s.imageSmoothingQuality = 'high';
    s.fillStyle = ground;
    s.fillRect(0, 0, width, height);
    s.drawImage(image, 0, 0, width, height);
    return s.getImageData(0, 0, width, height).data;
  }));
  return p!.length === q!.length ? Math.sqrt(p!.reduce((all, v, i) => all + (v - q![i]!) ** 2, 0) / p!.length) / 255 : 1;
}, [[a, b], width, brand.neutrals.page!.hex] as const);

for (const [name, most, folder] of [['readme-header-3200x1280', 0.03, 'png'], ['1280x640', 0.03, '../social/github'], ['lockup-2048', 0.02, 'png'], ['lockup-edge-2400', 0.02, 'png'], ['logo-1024', 0.01, 'png']] as const)
  test(`Leritos's ${name} is the one in metabox`, async () => {
    const theirs = url(readFileSync(join(root, `tests/pictures/metabox/leritos-${name}.jpg`)), 'jpeg');
    const much = await apart(url(file('leritos', `${folder}/leritos-${name}.png`), 'png'), theirs);
    assert.ok(much < most, `${much} apart`);
    // the same picture of another product is not
    assert.ok(await apart(url(file('onix', `${folder}/onix-${name}.png`), 'png'), theirs) > most * 2);
  });

for (const id of ids) {
  test(`${id}: every file is there, at its size, and says what made it`, () => {
    const small = brand.products[id]!.markSmall ? [`svg/${id}-mark-small-white.svg`, `svg/${id}-mark-small.svg`] : [];
    assert.deepEqual([...sets.get(id)!.keys()].sort(), [
      `png/${id}-lockup-2048.png`, `png/${id}-lockup-edge-2400.png`, `png/${id}-logo-1024.png`, `png/${id}-mark-512.png`,
      `png/${id}-readme-header-3200x1280.png`, `../social/github/${id}-1280x640.png`,
      `svg/${id}-lockup-edge.svg`, `svg/${id}-lockup.svg`, `svg/${id}-logo.svg`, `svg/${id}-mark-animated.svg`,
      `svg/${id}-mark-black.svg`, ...small, `svg/${id}-mark-white.svg`, `svg/${id}-mark.svg`,
    ].sort());
    const sizes: Record<string, [number, number]> = {
      'lockup-2048': [2048, 1152], 'lockup-edge-2400': [2400, 900], 'logo-1024': [1024, 1024], 'mark-512': [512, 512],
      'readme-header-3200x1280': [3200, 1280], '1280x640': [1280, 640],
    };
    for (const [name, size] of Object.entries(sizes)) {
      const png = file(id, `${name === '1280x640' ? '../social/github' : 'png'}/${id}-${name}.png`);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size, name);
    }
    for (const [name, data] of sets.get(id)!) assert.ok(data.includes(stamp('product')), name);
  });

  test(`${id}: its SVG files need no font and no other file, and its marks are mark.svg`, () => {
    const { mark } = brand.products[id]!, shapes = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map(m => m[1]!);
    for (const [name, data] of sets.get(id)!) if (name.endsWith('.svg')) {
      const svg = data.toString().replace(/data:image\/jpeg;base64,[^"]+/, 'data:');
      assert.doesNotMatch(svg, /<text|font-family|NaN|undefined|href="(?!data:|#)/, name);
      if (!name.includes('small')) for (const shape of shapes(mark)) assert.ok(shapes(svg).includes(shape), `${name} has another shape`);
    }
    assert.equal(file(id, `svg/${id}-mark.svg`).toString().replace(/<!--.*?-->/, '').trim(), mark.trim());
    for (const [name, hex] of [['white', '#ffffff'], ['black', '#000000']]) {
      const svg = file(id, `svg/${id}-mark-${name}.svg`).toString();
      assert.match(svg, new RegExp(`fill="${hex}"`));
      assert.doesNotMatch(svg, /gradient/i);
    }
  });

  test(`${id}: the animated mark stays in its file, and ends as the mark`, async () => {
    const svg = file(id, `svg/${id}-mark-animated.svg`).toString(), all = [...svg.matchAll(/values="([^"]+)"/g)].map(m => m[1]!.split(';'));
    assert.ok(all.length);
    for (const values of all) {
      // a browser can only move between two shapes that have the same steps
      assert.equal(new Set(values.map(d => d.replace(/-?[\d.]+/g, '0'))).size, 1);
      for (const n of values.join(' ').match(/-?[\d.]+/g)!) assert.ok(+n >= 0 && +n <= 96, `${n} is outside`);
    }
    // its last moment is close enough to the mark that nobody sees the change
    const last = svg.replace(/<style>.*?<\/style>/, '').replace(/<g class="still">.*<\/g>/s, '').replace(/ d="[^"]*"(?=><animate)/g, () => ` d="${all.shift()!.at(-1)}"`).replace(/<animate[^>]*>/g, '');
    const much = await apart(url(Buffer.from(last.replace('width="96" height="96"', 'width="384" height="384"')), 'svg+xml'), url(file(id, `png/${id}-mark-512.png`), 'png'), 96);
    assert.ok(much < 0.04, `${much} apart`);
  });
}

test('a new line in product.json gives a new header, and leaves the marks alone', async () => {
  const leritos = brand.products.leritos!, changed: Brand = { ...brand, products: { leritos: { ...leritos, line: 'A desk for your terminal.' } } };
  const [again, now] = await Promise.all([make(browser, brand, 'leritos'), make(browsers[1]!, changed, 'leritos')]), was = sets.get('leritos')!;
  const different = (a: Map<string, Buffer>) => [...a].filter(([name, data]) => !data.equals(was.get(name)!)).map(([name]) => name).sort();
  assert.deepEqual(different(again), [], 'the same facts make the same files');
  assert.deepEqual(different(now), ['../social/github/leritos-1280x640.png', 'png/leritos-readme-header-3200x1280.png']);
});

test('only what changed is written, and a new version alone changes nothing', t => {
  // a product's folder has others beside it
  const dir = mkdtempSync(join(tmpdir(), 'kit-')), to = join(dir, 'leritos');
  t.after(() => rmSync(dir, { recursive: true }));
  const files = sets.get('leritos')!, mark = 'svg/leritos-mark.svg', logo = 'png/leritos-logo-1024.png';
  assert.equal(write(files, to).length, files.size);
  utimesSync(join(to, mark), 1, 1);
  const newer = new Map([...files].map(([name, data]) => [name, name.endsWith('.svg') ? Buffer.from(data.toString().replace(/Underlight [\d.]+/, 'Underlight 99.0.0')) : data]));
  assert.deepEqual(write(newer, to), []);
  assert.equal(statSync(join(to, mark)).mtimeMs, 1000);
  assert.deepEqual(write(new Map([[logo, files.get('png/leritos-mark-512.png')!]]), to), [logo]);
});

/** How much of the ground is left around everything that can be seen, in px. */
const margin = (a: string): Promise<number> => page.evaluate(async url => {
  const image = new Image();
  image.src = url;
  await image.decode();
  const s = document.createElement('canvas').getContext('2d')!, { width: w, height: h } = image;
  s.canvas.width = w;
  s.canvas.height = h;
  s.drawImage(image, 0, 0);
  const { data } = s.getImageData(0, 0, w, h);
  let room = Math.min(w, h);
  for (let i = 0; i < data.length; i += 4) if (Math.max(data[i]!, data[i + 1]!, data[i + 2]!) > 40) { const x = (i >> 2) % w, y = (i >> 2) / w | 0; room = Math.min(room, x, y, w - 1 - x, h - 1 - y); }
  return room;
}, a);

test('a release has its cover and its square one', async () => {
  const files = await make(browser, brand, 'wondertone', 'release', { version: 'v0.7', line: 'Faster & <smaller>.' });
  assert.deepEqual([...files].map(([name, png]) => [name, png.readUInt32BE(16), png.readUInt32BE(20)]).sort(), [['releases/v0.7-square.png', 1080, 1080], ['releases/v0.7.png', 1600, 900]]);
});

test('the version is what you see first on a release', async () => {
  const at = async (version: string, line = 'The same line.') => make(browser, brand, 'wondertone', 'release', { version, line });
  const [one, two] = [await at('v0.6'), await at('v0.7')];
  for (const name of ['', '-square']) assert.ok(await apart(url(one.get(`releases/v0.6${name}.png`)!, 'png'), url(two.get(`releases/v0.7${name}.png`)!, 'png')) > 0.01, `v0.6 and v0.7 look the same on ${name || 'the cover'}`);
});

test('a long version still fits on a release', async () => {
  for (const version of ['v0.1', 'v0.1.3', 'v10.20.30']) {
    const files = await make(browser, brand, 'imnetia', 'release', { version, line: 'A line.' });
    for (const [name, png] of files) assert.ok(await margin(url(png, 'png')) >= 56, `${name} comes too close to an edge`);
  }
});

test('GitHub can make every product and every recipe', () => {
  const [products, recipes] = [...readFileSync(join(root, '.github/workflows/make.yml'), 'utf8').matchAll(/options: \[(.*)\]/g)].map(m => m[1]!.split(', '));
  assert.deepEqual(products, ids);
  assert.deepEqual(recipes, Object.keys(RECIPES));
});

test('a product that is not there is refused', async () => {
  await assert.rejects(make(browser, brand, 'nothing'), /There is no product called "nothing"/);
});
