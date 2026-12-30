import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from './helpers.ts';
import { wrongImports } from './imports.ts';

test('imports in src only go down', () => {
  const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts')).map(f => f.replaceAll('\\', '/'));
  assert.ok(files.length > 0);
  assert.deepEqual(files.flatMap(file => wrongImports(file, readFileSync(join(root, 'src', file), 'utf8'))), []);
});

for (const [file, code] of [
  ['draw/film.ts', "import { load } from '../brand/index.ts';"],
  ['page/scene.ts', "import type { Brand } from '../brand/index.ts';\nimport { film } from '../draw/film.ts';"],
  ['kit/make.ts', "import { film } from '../draw/film.ts';"],
  ['check/colour.ts', "import { load } from '../brand/index.ts';"],
  ['brand/load.ts', "import { readFileSync } from 'node:fs';\nimport { Fact } from './fact.ts';"],
  ['brand/plain.ts', "import motion from '../../brand/motion.json' with { type: 'json' };"],
  ['brand/load.ts', "/**\n * import it from '../page/scene.ts'\n */"],
] as const) test(`allowed: ${file} ${code.slice(0, 60)}`, () => assert.deepEqual(wrongImports(file, code), []));

for (const [file, code, says] of [
  ['brand/load.ts', "import { film } from '../draw/film.ts';", 'src/brand/load.ts imports ../draw/film.ts, and brand may not read draw'],
  ['draw/film.ts', "import type { Scene } from '../page/scene.ts';", 'src/draw/film.ts imports ../page/scene.ts, and draw may not read page'],
  ['page/scene.ts', "export * from '../kit/make.ts';", 'src/page/scene.ts imports ../kit/make.ts, and page may not read kit'],
  ['kit/make.ts', "const page = await import('../page/scene.ts');", 'src/kit/make.ts imports ../page/scene.ts, and kit may not read page'],
  ['check/colour.ts', "import '../draw/film.ts';", 'src/check/colour.ts imports ../draw/film.ts, and check may not read draw'],
  ['draw/film.ts', "import {\n  a,\n  b,\n} from '../page/scene.ts';", 'src/draw/film.ts imports ../page/scene.ts, and draw may not read page'],
  ['draw/deep/film.ts', "import { a } from '../../page/scene.ts';", 'src/draw/deep/film.ts imports ../../page/scene.ts, and draw may not read page'],
  ['draw/film.ts', "import tone from '../../draft/film.js';", 'src/draw/film.ts imports ../../draft/film.js, which is outside src'],
  ['draw/film.ts', "import motion from '../../brand/motion.json' with { type: 'json' };", 'src/draw/film.ts imports ../../brand/motion.json, which only brand may read'],
  ['draw/film.ts', 'await import(name);', "src/draw/film.ts has an import() that isn't plain text, so nobody can tell what it reads"],
  ['glow/glow.ts', "import { a } from './b.ts';", "src/glow/glow.ts isn't in one of the parts: brand, draw, page, kit, check"],
] as const) test(`refused: ${file} ${code.slice(0, 60)}`, () => assert.deepEqual(wrongImports(file, code), [says]));
