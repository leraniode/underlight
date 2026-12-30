/** Dresses pages: node tools/page.ts <folder with .html files> <folder to write to> */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from '../src/brand/index.ts';
import { dress, type Where } from '../src/page/dress.ts';
import { font, fontFiles, inlined, root, script, styles } from './files.ts';

/** What a folder of pages may bring beside its HTML: a script of its own, and facts to write in the words. */
async function brought(from: string): Promise<{ js: string; facts: NonNullable<Where['facts']> }> {
  const main = join(from, 'main.ts'), facts = join(from, 'facts.ts');
  return {
    js: await script(existsSync(main) ? main : join(root, 'src/page/main.ts')),
    facts: existsSync(facts) ? (await import(pathToFileURL(resolve(facts)).href) as { facts: NonNullable<Where['facts']> }).facts : {},
  };
}

/** A page of a folder as one file that needs nothing beside it, for a test or for sending to somebody. */
export async function single(from: string): Promise<(html: string) => string> {
  const brand = load(), [css, { js, facts }] = await Promise.all([styles(brand, inlined), brought(from)]);
  const picture = (file: string) => `data:image/${file.split('.').pop()};base64,${readFileSync(join(from, file)).toString('base64')}`;
  return html => dress(html, brand, { facts })
    .replace('<link rel="stylesheet" href="underlight/underlight.css">', () => `<style>${css}</style>`)
    .replace('<script defer src="underlight/underlight.js"></script>\n', '')
    .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, file: string) => `<style>${readFileSync(join(from, file), 'utf8')}</style>`)
    .replace(/(<img src=")(media\/[^"]+)/g, (_, tag: string, file: string) => tag + picture(file))
    .replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
}

/** Dresses every page of a folder, and puts what they need beside them. */
export async function pages(from: string, to: string): Promise<void> {
  const brand = load(), files = join(to, 'underlight');
  mkdirSync(join(files, 'fonts'), { recursive: true });
  const [css, { js, facts }] = await Promise.all([styles(brand, file => `fonts/${file}`), brought(from)]);
  writeFileSync(join(files, 'underlight.css'), css);
  writeFileSync(join(files, 'underlight.js'), js);
  for (const file of fontFiles) writeFileSync(join(files, 'fonts', file), font(file));
  for (const file of readdirSync(from)) {
    if (file.endsWith('.html')) writeFileSync(join(to, file), dress(readFileSync(join(from, file), 'utf8'), brand, { facts }));
    else if (!file.endsWith('.ts')) cpSync(join(from, file), join(to, file), { recursive: true });
  }
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) throw new Error('Say which folder has the pages, and which folder to write to');
  await pages(from, to);
}
