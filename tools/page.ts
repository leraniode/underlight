/** Dresses pages: node tools/page.ts <folder with .html files> <folder to write to> */
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from '../src/brand/index.ts';
import { dress } from '../src/page/dress.ts';
import { font, fontFiles, inlined, script, styles } from './files.ts';

/** A page as one file that needs nothing beside it, for a test or for sending to somebody. */
export async function single(): Promise<(html: string) => string> {
  const brand = load(), [css, js] = await Promise.all([styles(brand, inlined), script('src/page/main.ts')]);
  return html => dress(html, brand)
    .replace('<link rel="stylesheet" href="underlight/underlight.css">', () => `<style>${css}</style>`)
    .replace('<script defer src="underlight/underlight.js"></script>\n', '')
    .replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) throw new Error('Say which folder has the pages, and which folder to write to');
  const brand = load(), files = join(to, 'underlight');
  mkdirSync(join(files, 'fonts'), { recursive: true });
  const [css, js] = await Promise.all([styles(brand, file => `fonts/${file}`), script('src/page/main.ts')]);
  writeFileSync(join(files, 'underlight.css'), css);
  writeFileSync(join(files, 'underlight.js'), js);
  for (const file of fontFiles) writeFileSync(join(files, 'fonts', file), font(file));
  for (const file of readdirSync(from)) {
    if (file.endsWith('.html')) writeFileSync(join(to, file), dress(readFileSync(join(from, file), 'utf8'), brand));
    else cpSync(join(from, file), join(to, file), { recursive: true });
  }
}
