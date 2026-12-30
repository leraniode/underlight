/** Builds the page with every drawing on it, as one file: node tools/draw.ts <file> */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { css, load } from '../src/brand/index.ts';
import { faces, inlined, root, script } from './files.ts';

const from = join(root, 'pages/draw');

export async function page(): Promise<string> {
  const brand = load(), read = (file: string) => readFileSync(join(from, file), 'utf8');
  const code = await script(join(from, 'main.ts'));
  const safe = (code: string) => code.replaceAll('</script', '<\\/script');
  const parts: Record<string, string> = {
    style: [faces(inlined), css(brand), read('style.css')].join('\n'),
    brand: JSON.stringify(brand).replaceAll('<', '\\u003c'),
    script: safe(code),
  };
  return read('index.html').replace(/<!-- (style|brand|script) -->|\/\* (style|brand|script) \*\//g, (_, a?: string, b?: string) => parts[(a ?? b)!]!);
}

if (import.meta.main) {
  const out = process.argv[2];
  if (!out) throw new Error('Say which file to write, such as dist/draw.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await page());
}
