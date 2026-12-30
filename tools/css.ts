/** Writes the CSS variables from brand/: node tools/css.ts <file> */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { css, load } from '../src/brand/index.ts';

const out = process.argv[2];
if (!out) throw new Error('Say which file to write, such as dist/brand.css');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, css(load()));
