import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from './helpers.ts';

// Needs Go, and the internet the first time, to get Glitter.
test('brand/colour.json is what tools/colour makes', () => {
  const made = execFileSync('go', ['run', '.'], {
    cwd: join(root, 'tools/colour'), encoding: 'utf8', env: { ...process.env, GOPRIVATE: 'github.com/leraniode/*' },
  });
  assert.equal(readFileSync(join(root, 'brand/colour.json'), 'utf8'), made);
});
