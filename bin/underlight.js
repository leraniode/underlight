#!/usr/bin/env node
/**
 * The command a site uses: underlight page <folder with pages> <folder to write to>
 *
 * Node doesn't run TypeScript inside node_modules, so this makes one plain file of tools/page.ts first, every time.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..'), [what, from, to] = process.argv.slice(2);
if (what !== 'page' || !from || !to) {
  console.error('underlight page <folder with pages> <folder to write to>');
  process.exit(1);
}

const { outputFiles: [made] } = await build({
  entryPoints: [join(root, 'tools/page.ts')], bundle: true, write: false, platform: 'node', format: 'esm', external: ['esbuild'],
  // a file still has to find what lies beside it once it's part of another file
  plugins: [{
    name: 'where a file is',
    setup: ({ onLoad }) => onLoad({ filter: /\.ts$/ }, ({ path }) => ({
      loader: 'ts',
      contents: readFileSync(path, 'utf8').replaceAll('import.meta.dirname', JSON.stringify(dirname(path))).replaceAll('import.meta.main', 'false'),
    })),
  }],
});
const file = join(root, 'dist/page.js');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, made.contents);
const { pages } = await import(pathToFileURL(file).href);
await pages(from, to);
