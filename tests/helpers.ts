import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';

export const root = join(import.meta.dirname, '..');

/** A copy of brand/ to break. It is deleted when the test ends. */
export function copyOfBrand(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'underlight-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const heavy = ['web', 'whole'].map(folder => join(root, 'brand', 'fonts', folder));
  cpSync(join(root, 'brand'), join(dir, 'brand'), { recursive: true, filter: from => !heavy.includes(from) });
  return join(dir, 'brand');
}

/** A copy of brand/ with one JSON file changed. */
export function brandWith(t: TestContext, file: string, change: (json: any) => void): string {
  const dir = copyOfBrand(t), path = join(dir, file), json = JSON.parse(readFileSync(path, 'utf8'));
  change(json);
  writeFileSync(path, JSON.stringify(json));
  return dir;
}
