/**
 * Makes a product's pictures: npm run make -- leritos --to ../metabox/leritos
 * A release: npm run make -- wondertone --recipe release --version v0.7 --line "What changed." --to ../metabox/wondertone
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { crc32 } from 'node:zlib';
import { build } from 'esbuild';
import { type Browser, chromium, type Page } from 'playwright';
import { type Brand, css, load, product as named } from '../src/brand/index.ts';
import { animated, plain, tile } from '../src/kit/marks.ts';
import { type Drawing, type Picture, type RecipeName, RECIPES } from '../src/kit/recipes.ts';
import type { Studio } from '../src/kit/studio.ts';
import type { Words } from '../src/kit/templates.ts';
import { faces, inlined, root } from './files.ts';

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

/** Every file says what made it. */
export const stamp = (recipe: string) => `Underlight ${version}, ${recipe} recipe`;
const STAMPED = /<!-- Made by Underlight [^>]*-->/;

const signed = (svg: string, recipe: string) => `${svg.trimEnd().replace(/^<svg[^>]*>/, tag => `${tag}<!-- Made by ${stamp(recipe)} -->`)}\n`;

/** A PNG keeps words in a chunk of its own, after the first one. */
function signedPicture(png: Buffer, recipe: string): Buffer {
  const body = Buffer.from(`tEXtSoftware\0${stamp(recipe)}`, 'latin1'), chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(body.length - 4, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);
}
/** The same file without what made it, so a new version alone doesn't change every file. */
function bare(file: string, data: Buffer): Buffer {
  if (file.endsWith('.svg')) return Buffer.from(data.toString().replace(STAMPED, ''));
  return data.toString('latin1', 37, 50) === 'tEXtSoftware\0' ? Buffer.concat([data.subarray(0, 33), data.subarray(33 + 12 + data.readUInt32BE(33))]) : data;
}

/** All files of a recipe, by their place in the product's folder. */
export async function make(browser: Browser, brand: Brand, id: string, recipe: RecipeName = 'product', words: Words = {}): Promise<Map<string, Buffer>> {
  const product = named(brand, id), { drawings, pictures } = RECIPES[recipe](brand, product, words), files = new Map<string, Buffer>();
  const js = (await build({ entryPoints: [join(root, 'src/kit/studio.ts')], bundle: true, format: 'iife', write: false })).outputFiles[0]!.text;
  const style = [faces(inlined), css(brand), readFileSync(join(root, 'src/kit/kit.css'), 'utf8')].join('\n');
  const open = async (scale: number) => {
    const page = await browser.newPage({ deviceScaleFactor: scale });
    page.on('pageerror', error => { throw error; });
    await page.setContent(`<!DOCTYPE html><html><head><style>${style}</style></head><body></body></html>`);
    await page.addScriptTag({ content: js });
    return page;
  };

  const shoot = async (page: Page, scale: number, { file, template, width, height }: Picture) => {
    const size = await page.evaluate(([b, i, t, w]) => (window as unknown as { studio: Studio }).studio.show(b, i, t, w), [brand, id, template, words] as const);
    if (size.width * scale !== width || size.height * scale !== height) throw new Error(`${file} would be ${size.width * scale} by ${size.height * scale}, and should be ${width} by ${height}`);
    await page.setViewportSize({ width: size.width, height: size.height });
    files.set(file, signedPicture(await page.screenshot({ omitBackground: size.clear }), recipe));
  };
  const [white, black] = ['#ffffff', '#000000'];
  const draw = async (page: Page, { file, svg }: Drawing) => {
    const text = async () => {
      switch (svg) {
        case 'mark': return product.mark;
        case 'white': return plain(product.mark, white);
        case 'black': return plain(product.mark, black);
        case 'small': return product.markSmall!;
        case 'small-white': return plain(product.markSmall!, white);
        case 'logo': return tile(product, brand.neutrals.page!.hex);
        case 'animated': return animated(product);
        default: return page.evaluate(([b, i, t]) => (window as unknown as { studio: Studio }).studio.svg(b, i, t), [brand, id, svg] as const);
      }
    };
    files.set(file, Buffer.from(signed(await text(), recipe)));
  };
  // a page takes its time to read the fonts, so there is one for each scale, and it's used again
  await Promise.all([1, 2].map(async scale => {
    const mine = pictures.filter(({ template }) => (SCALE[template] ?? 1) === scale);
    if (scale !== 1 && !mine.length) return;
    const page = await open(scale);
    try {
      if (scale === 1) for (const drawing of drawings) await draw(page, drawing);
      for (const picture of mine) await shoot(page, scale, picture);
    } finally { await page.close(); }
  }));
  return files;
}
/** How much larger than its page a picture is. */
const SCALE: Partial<Record<Picture['template'], number>> = { header: 2, logo: 2 };

/** Writes what is different, and answers with the names of those files. */
export function write(files: Map<string, Buffer>, to: string): string[] {
  return [...files].filter(([file, data]) => {
    const path = join(to, file);
    if (existsSync(path) && bare(file, readFileSync(path)).equals(bare(file, data))) return false;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
    return true;
  }).map(([file]) => file).sort();
}

if (import.meta.main) {
  const { positionals: [id], values: { to, recipe = 'product', version, line } } = parseArgs({
    allowPositionals: true, options: { to: { type: 'string' }, recipe: { type: 'string' }, version: { type: 'string' }, line: { type: 'string' } },
  });
  if (version || line) if (recipe !== 'release') throw new Error('Only a release has a version and a line. A product\'s line is in brand/products/, in its product.json');
  if (!id || !to) throw new Error('Say which product, and where to: npm run make -- leritos --to ../metabox/leritos');
  if (!Object.hasOwn(RECIPES, recipe)) throw new Error(`There is no recipe called "${recipe}". There are: ${Object.keys(RECIPES).join(', ')}`);
  if (recipe === 'release' && !/^v\d+(\.\d+)*$/.test(version ?? '')) throw new Error('A release needs a version, like --version v0.6');
  const browser = await chromium.launch();
  try {
    const files = await make(browser, load(), id, recipe as RecipeName, { ...(version && { version }), ...(line && { line }) }), changed = write(files, to);
    console.log(changed.length ? changed.map(file => `wrote ${file}`).join('\n') : 'Nothing changed');
  } finally { await browser.close(); }
}
