import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from '../src/brand/index.ts';
import { LOOK, PACE, tuned } from '../src/brand/plain.ts';
import { brandWith, root } from './helpers.ts';

test('nothing changed gives the same file, to the letter', () => {
  assert.equal(tuned({ ...LOOK, ...PACE }), readFileSync(join(root, 'brand/film.json'), 'utf8'));
});

test('what the sliders say comes back out of brand/', t => {
  const dir = brandWith(t, 'film.json', () => {});
  writeFileSync(join(dir, 'film.json'), tuned({ fold: 61, light: 0.55, become: 6.5 }));
  const { look, pace, ribbon } = load(dir), now = load();
  assert.deepEqual(look, { ...now.look, fold: 61, light: 0.55 });
  assert.deepEqual(pace, { ...now.pace, become: 6.5 });
  assert.deepEqual(ribbon, now.ribbon);
});

test('a slider that is not in the file is refused', () => {
  assert.throws(() => tuned({ glow: 1 }), { message: 'film.json has no number called "glow"' });
});
