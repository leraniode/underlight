import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, product } from '../src/brand/index.ts';
import { flat } from '../src/draw/flat.ts';

const brand = load();

test('at 1 the file is mark.svg itself, not one made again', () => {
  for (const p of Object.values(brand.products)) assert.equal(flat(p).svg(1), p.mark);
});

test('on the way it is one path in the duet, from the top left to the bottom right', () => {
  const p = product(brand, 'leritos'), svg = flat(p).svg(0.5), [a, b] = p.duet.colours;
  assert.match(svg, /x1="14" y1="14" x2="82" y2="82"/);
  assert.ok(svg.indexOf(a.hex) < svg.indexOf(b.hex));
  assert.equal(svg.match(/<path/g)?.length, 1);
  assert.doesNotMatch(svg, /NaN|undefined/);
});
