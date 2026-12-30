/** What a page needs beside its HTML: the styles, the script and the fonts. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, type BuildOptions, type BuildResult } from 'esbuild';
import { type Brand, css } from '../src/brand/index.ts';

export const root = join(import.meta.dirname, '..');

const FONTS = [
  ['Leraniode Word', 'LeraniodeWord', '400'],
  ['Sora', 'Sora-Latin', '100 800'],
  ['IBM Plex Sans', 'IBMPlexSans-Regular-Latin1', '400'],
  ['IBM Plex Sans', 'IBMPlexSans-Medium-Latin1', '500'],
  ['Martian Mono', 'MartianMono-Latin', '100 800'],
] as const;
export const fontFiles = FONTS.map(([, file]) => `${file}.woff2`);

export const font = (file: string) => readFileSync(join(root, 'brand/fonts/web', file));

/** The @font-face rules. `at` says where a font file is. */
export const faces = (at: (file: string) => string) => FONTS.map(([family, file, weight]) =>
  `@font-face { font-family: "${family}"; font-weight: ${weight}; font-display: ${file === 'LeraniodeWord' ? 'block' : 'swap'}; src: url(${at(`${file}.woff2`)}) format("woff2"); }`).join('\n');
export const inlined = (file: string) => `data:font/woff2;base64,${font(file).toString('base64')}`;

const TO: BuildOptions = { bundle: true, minify: true, format: 'iife', target: ['chrome120', 'firefox121', 'safari17.4'], external: ['fonts/*'], write: false };
const text = async (made: Promise<BuildResult>) => (await made).outputFiles![0]!.text;

export const script = (file: string) => text(build({ ...TO, entryPoints: [join(root, file)] }));
/** The styles every page wears, with the facts from brand/ in front. */
export const styles = (brand: Brand, at: (file: string) => string) => text(build({ ...TO, stdin: { loader: 'css', contents: [faces(at), css(brand), readFileSync(join(root, 'src/page/page.css'), 'utf8')].join('\n') } }));
