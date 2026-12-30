import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../src/brand/index.ts';
import { ease, gentle, LOOK, quick } from '../src/brand/plain.ts';

test('a curve starts at 0, ends at 1 and never goes back', () => {
  for (const curve of [gentle, quick]) {
    assert.equal(curve(-1), 0);
    assert.equal(curve(0), 0);
    assert.equal(curve(1), 1);
    assert.equal(curve(2), 1);
    for (let i = 1; i <= 100; i++) assert.ok(curve(i / 100) > curve((i - 1) / 100));
  }
});

test('a straight curve changes nothing', () => assert.ok(Math.abs(ease([0.3, 0.3, 0.7, 0.7])(0.4) - 0.4) < 1e-4));

test('quick leaves fast, gentle leaves slowly', () => {
  assert.ok(quick(0.2) > 0.5);
  assert.ok(gentle(0.2) < 0.15);
});

test('what a page is given is what brand/ says', () => {
  const { look, motion } = load();
  assert.deepEqual(LOOK, look);
  for (const x of [0.1, 0.5, 0.9]) {
    assert.equal(gentle(x), ease(motion.curve.gentle!)(x));
    assert.equal(quick(x), ease(motion.curve.quick!)(x));
  }
});
