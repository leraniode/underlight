/** Builds the page with every drawing on it, as one file: node tools/draw.ts <file> */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import { css, load } from '../src/brand/index.ts';

const root = join(import.meta.dirname, '..'), from = join(root, 'pages/draw');

const FONTS = [
  ['Sora', 'Sora-Latin', '100 800'],
  ['IBM Plex Sans', 'IBMPlexSans-Regular-Latin1', '400'],
  ['Martian Mono', 'MartianMono-Latin', '100 800'],
] as const;

export async function page(): Promise<string> {
  const brand = load(), read = (file: string) => readFileSync(join(from, file), 'utf8');
  const script = await build({ entryPoints: [join(from, 'main.ts')], bundle: true, minify: true, format: 'iife', write: false });
  const fonts = FONTS.map(([family, file, weight]) =>
    `@font-face { font-family: "${family}"; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(join(root, `brand/fonts/web/${file}.woff2`), 'base64')}) format("woff2"); }`);
  const safe = (code: string) => code.replaceAll('</script', '<\\/script');
  const parts: Record<string, string> = {
    style: [...fonts, css(brand), read('style.css')].join('\n'),
    brand: JSON.stringify(brand).replaceAll('<', '\\u003c'),
    script: safe(script.outputFiles[0]!.text),
  };
  return read('index.html').replace(/<!-- (style|brand|script) -->|\/\* (style|brand|script) \*\//g, (_, a?: string, b?: string) => parts[(a ?? b)!]!);
}

if (import.meta.main) {
  const out = process.argv[2];
  if (!out) throw new Error('Say which file to write, such as dist/draw.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await page());
}
