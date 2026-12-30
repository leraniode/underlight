/** Says what's wrong with a folder of files: npm run check -- ../metabox. It never changes one. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Browser, type BrowserContext, chromium } from 'playwright';
import { type Brand, load } from '../src/brand/index.ts';
import { apart, eye, faint, type Finding, lost, missing, named, should, type Solid, wrongColours, wrongFonts, wrongHues, wrongLinks, wrongText } from '../src/check/index.ts';

const PICTURES: Record<string, string> = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp' };
/** Files with colours and fonts in them. */
const DRAWN = ['.svg', '.html', '.css'], LINKED = ['.md', '.html', '.svg'];
/** How large a mark is drawn, and how large it is when its shape is compared, in px. */
const LARGE = 384, SMALL = 128;

function list(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => relative(dir, join(f.parentPath, f.name)).split(sep).join('/'))
    .filter(file => !/(^|\/)(\.git|node_modules)\//.test(file)).sort();
}

/** Does something with each, a few at the same time. */
async function each<T>(all: T[], many: number, work: (one: T) => Promise<void>): Promise<void> {
  const waiting = [...all];
  await Promise.all(Array.from({ length: many }, async () => { while (waiting.length) await work(waiting.shift()!); }));
}

const data = (kind: string, bytes: Buffer) => `data:image/${kind};base64,${bytes.toString('base64')}`;

export async function check(browser: Browser, brand: Brand, dir: string): Promise<Finding[]> {
  const files = list(dir), there = new Set(files), text = (file: string) => readFileSync(join(dir, file), 'utf8');
  const found: Finding[] = missing(brand, there);
  // nothing in these files may run, and nothing may come from the internet
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1600, height: 900 } });
  await context.route(/^(?!file:|data:)/, route => route.abort());
  try {
    const page = await context.newPage(), drawn = files.filter(file => DRAWN.includes(extname(file))), limits = brand.limits;
    for (const file of files.filter(file => LINKED.includes(extname(file)))) found.push(...wrongLinks(file, text(file), there));
    for (const file of drawn) {
      const all = text(file);
      found.push(...wrongColours(brand, file, all, await page.evaluate(eye.hexes, named(all))), ...wrongFonts(brand, file, all), ...(file.endsWith('.svg') ? wrongText(file, all) : []));
    }
    await Promise.all([
      each(files.filter(file => PICTURES[extname(file)]), 4, async file => {
        // only a picture about a product has a duet to be in
        if (wrongHues(brand, file, new Array<number>(72).fill(1)).length) found.push(...wrongHues(brand, file, await page.evaluate(eye.hues, data(PICTURES[extname(file)]!, readFileSync(join(dir, file))))));
      }),
      each(files.filter(file => file.endsWith('.html')), 3, async file => {
        const shown = await context.newPage();
        await shown.goto(pathToFileURL(join(dir, file)).href);
        const lines = await shown.evaluate(eye.lines), picture = await shown.screenshot({ fullPage: true });
        await shown.close();
        const behind = await page.evaluate(eye.behind, [data('png', picture), lines.map(({ boxes }) => boxes)] as const);
        found.push(...faint(limits, file, lines.map((line, i) => ({ ...line, behind: behind[i]! }))));
      }),
      marks(context, brand, there, text, found),
    ]);
  } finally { await context.close(); }
  return found.sort((a, b) => Number(a.file > b.file) - Number(a.file < b.file));
}

async function marks(context: BrowserContext, brand: Brand, there: Set<string>, text: (file: string) => string, found: Finding[]): Promise<void> {
  const page = await context.newPage();
  await page.setViewportSize({ width: LARGE, height: LARGE });
  const shot = async () => data('png', await page.screenshot({ omitBackground: true }));
  const draw = async (svg: string) => {
    await page.setContent(`<style>body{margin:0;overflow:hidden;background:none}body>svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    return page.evaluate(eye.finish);
  };
  const solid = async (picture: string, size: number): Promise<Solid> => ({ size, at: await page.evaluate(eye.solid, [picture, size] as const) });
  /** The shape alone, whatever is around it. The second look is sharper, because the first one may be of something tiny. */
  const shape = async () => {
    for (let look = 0; look < 2; look++) await page.evaluate(eye.closer, await shot());
    return solid(await shot(), SMALL);
  };
  const truths = new Map<string, Solid>();
  for (const { file, is, product, size } of should(brand, there)) {
    if (size || !there.has(file) || !['mark', 'white', 'black', 'small', 'small-white', 'animated', 'word'].includes(is)) continue;
    const own = product ? brand.products[product]! : undefined, small = is.startsWith('small'), what = is === 'word' ? 'word' : 'mark';
    const [truth, svg] = own ? [`products/${product}/mark${small ? '-small' : ''}.svg`, small ? own.markSmall! : own.mark] : [`leraniode/${what}.svg`, brand.leraniode[what]];
    if (!truths.has(truth)) { await draw(svg); truths.set(truth, await shape()); }
    const ends = await draw(text(file)), moves = /<animate|@keyframes/.test(text(file)), picture = await shot();
    if (!ends) found.push({ file, found: 'a movement that never ends', expected: `it to end on the ${what}` });
    else if (apart(truths.get(truth)!, await shape()) > brand.limits.redrawn) found.push({ file, found: `another shape${moves ? ' at the end' : ''}`, expected: `the one in brand/${truth}` });
    if (moves || (is !== 'small' && (is !== 'mark' || own?.markSmall))) continue;
    const gone = lost(await solid(picture, LARGE), await solid(picture, brand.limits.smallest));
    if (gone > brand.limits.lost) found.push({ file, found: `that ${Math.round(gone * 100)}% of its shape is lost at ${brand.limits.smallest} px`, expected: `${brand.limits.lost * 100}% at most, or a small version of the mark` });
  }
}

/** The way GitHub reads a line about a file. */
const escaped = (words: string) => words.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

if (import.meta.main) {
  const [dir] = process.argv.slice(2);
  if (!dir || !statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw new Error('Say which folder: npm run check -- ../metabox');
  const browser = await chromium.launch();
  try {
    const found = await check(browser, load(), dir);
    for (const { file, found: what, expected } of found) console.log(`${file}\n  found     ${what}\n  expected  ${expected}`);
    if (process.env.GITHUB_ACTIONS) for (const { file, found: what, expected } of found) console.log(`::error file=${escaped(file).replaceAll(',', '%2C').replaceAll(':', '%3A')}::${escaped(`Found ${what}. Expected ${expected}`)}`);
    const many = new Set(found.map(({ file }) => file)).size;
    console.log(found.length ? `\n${found.length} wrong, in ${many} ${many === 1 ? 'file' : 'files'}` : 'Nothing wrong');
    if (found.length) process.exitCode = 1;
  } finally { await browser.close(); }
}
