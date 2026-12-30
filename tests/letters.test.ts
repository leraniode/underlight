import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../src/brand/index.ts';
import { letters } from '../src/draw/letters.ts';

const font = load().outlines, at = { x: 0, y: 100, size: 100 };

test('it counts letters and points, and a space is neither', () => {
  const one = letters(font, 'o').paths(at), two = letters(font, 'o o').paths(at);
  assert.equal(one.letters, 1);
  assert.equal(two.letters, 2);
  assert.equal(two.points, one.points * 2);
});

test('small letters have no arms', () => {
  assert.notEqual(letters(font, 'o').paths(at).arms, '');
  assert.equal(letters(font, 'o').paths({ ...at, size: 20 }).arms, '');
});

test('a page may say where each letter starts', () => {
  const placed = letters(font, 'oo').paths({ ...at, places: [{ x: 0, y: 100 }, { x: 0, y: 100 }] }).outline;
  assert.equal(placed, letters(font, 'o').paths(at).outline.repeat(2));
});

test('a letter without an outline is refused', () => {
  assert.throws(() => letters(font, 'ok ✓'), /^Error: There is no outline for "✓"$/);
});
