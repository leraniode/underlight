import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { css, load } from '../src/brand/index.ts';
import { brandWith, root } from './helpers.ts';

const lines = css(load()).split('\n').map(line => line.trim());
const has = (line: string) => assert.ok(lines.includes(line), `no line "${line}" in:\n${lines.join('\n')}`);

test('colours and curves go by their own names', () => {
  has('--page: oklch(0.0847 0 0); /* #020202 */');
  has('--violet: oklch(0.6391 0.2113 303.5); /* #a861f2 */');
  has('--quick: cubic-bezier(0.2, 0.8, 0.2, 1);');
});

test('everything else has its group in front', () => {
  has('--family-word: "Leraniode Word";');
  has('--family-heading: Sora, "IBM Plex Sans", sans-serif;');
  has('--size-16: 16px;');
  has('--line-heading: 1.15;');
  has('--space-24: 24px;');
  has('--corner-holding: 6px;');
  has('--time-beat: 400ms;');
});

test("a page wears Leraniode's duet until it says another", () => {
  has('--a: var(--violet);');
  has('--b: var(--pink);');
  has('[data-duet=ember] { --a: var(--red); --b: var(--pink); }');
});

test('every duet has a rule', () => {
  for (const name of Object.keys(load().duets)) assert.ok(lines.some(line => line.startsWith(`[data-duet=${name}] `)), name);
});

test('changing a value in brand changes the CSS', t => {
  const changed = css(load(brandWith(t, 'colour.json', j => {
    j.tone.red.$value.hex = '#ff0000';
    j.tone.red.$value.components = [0.628, 0.2577, 29.2];
  }))).split('\n');
  assert.deepEqual(changed.filter((line, i) => line !== css(load()).split('\n')[i]), ['  --red: oklch(0.628 0.2577 29.2); /* #ff0000 */']);
});

test('two facts that want the same variable are refused', t => {
  const dir = brandWith(t, 'motion.json', j => { j.curve.violet = j.curve.quick; });
  assert.throws(() => css(load(dir)), { message: 'Two facts in brand/ want to be --violet' });
});

const page = readFileSync(join(root, 'src/page/page.css'), 'utf8');

test('the page uses only variables that exist', () => {
  const written = new Set([...`${css(load())}\n${page}`.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  // One with a fallback, like var(--shade, 0), is set by a script.
  for (const [, name] of page.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(written.has(name!), name);
});

test('the page types nothing that brand/ has', () => {
  const ours = new Set([...css(load()).matchAll(/^\s*(--[\w-]+)\s*:/gm)].map(m => m[1]));
  assert.deepEqual([...page.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]).filter(name => ours.has(name) && name !== '--page'), []);
  const plain = page.replace(/\/\*[^]*?\*\//g, '');
  assert.doesNotMatch(plain, /#[0-9a-f]{3,8}\b|\b(rgba?|hsl|oklch)\(|cubic-bezier|\bease/i, 'a colour or a curve');
});

test('npm run css writes the file', t => {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const out = join(dir, 'new', 'brand.css');
  execFileSync(process.execPath, [join(root, 'tools/css.ts'), out]);
  assert.equal(readFileSync(out, 'utf8'), css(load()));
});
