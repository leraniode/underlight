import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, product, type Product } from '../src/brand/index.ts';
import { becoming, making, type Moving, rows } from '../src/draw/strips.ts';

const brand = load(), all = Object.values(brand.products);
const points = (strips: Moving[]) => strips.flatMap(s => [...s.x, ...s.y]);
const far = (a: Moving[], b: Moving[]) => {
  const p = points(a), q = points(b);
  assert.equal(p.length, q.length);
  return Math.max(...p.map((v, i) => Math.abs(v - q[i]!)));
};
const across = (s: Moving) => Math.max(...rows(s, 1).rows.map(r => Math.hypot(r[2] - r[0], r[3] - r[1])));

for (const p of all) {
  test(`${p.name}: at 0 it is the sign, at 1 it is the mark`, () => {
    const order = p.strips.order ?? p.strips.states[0]!.map((_, i) => i);
    for (const [at, state] of [[0, p.strips.states[0]!], [1, p.strips.states.at(-1)!]] as const)
      becoming(p)(at).forEach((strip, i) => {
        if (p.film.into?.[order[i]!] && at === 1) return; // taken in by another strip
        const should = state[order[i]!]!.p;
        const off = Math.max(...should.map((point, j) => Math.hypot(point[0]! - strip.x[j]!, point[1]! - strip.y[j]!)));
        assert.ok(off < 0.5, `strip ${i} is ${off.toFixed(2)} away at ${at}`);
      });
  });

  test(`${p.name}: the sign that was made is the sign it becomes from`, () => {
    assert.ok(far(making(p)(1), becoming(p)(0)) < 0.5);
  });

  test(`${p.name}: nothing is there before it is made`, () => {
    for (const strip of making(p)(0)) assert.ok(across(strip) < 0.4);
  });

  test(`${p.name}: a small step in the number is a small step in the drawing`, () => {
    for (let at = 0; at < 1; at += 0.02) assert.ok(far(becoming(p)(at), becoming(p)(at + 0.0005)) < 1, `it jumps at ${at.toFixed(2)}`);
  });
}

test('the same number gives the same drawing, whatever was drawn before', () => {
  const moving = becoming(product(brand, 'leritos')), first = points(moving(0.3));
  moving(0.9);
  assert.deepEqual(points(moving(0.3)), first);
});

test('a way that nobody wrote is refused', () => {
  const p: Product = { ...product(brand, 'onix'), film: { ...product(brand, 'onix').film, way: 'fly' } };
  assert.throws(() => making(p), /^Error: Onix is made by "fly", and there is no way called that\. There are: book, /);
});
