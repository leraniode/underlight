import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from '../tools/files.ts';

test('a site can install it, and dress a page that has a script and facts of its own', t => {
  const site = mkdtempSync(join(tmpdir(), 'site-')), modules = join(site, 'node_modules'), run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: site, encoding: 'utf8', stdio: 'pipe' });
  t.after(() => rmSync(site, { recursive: true }));
  // what npm would put there, without asking the network for it
  const [{ filename }] = JSON.parse(run('npm', 'pack', root, '--json', '--ignore-scripts'));
  mkdirSync(modules);
  run('tar', '-xzf', filename, '-C', modules);
  run('mv', join(modules, 'package'), join(modules, 'underlight'));
  for (const name of ['esbuild', '@esbuild']) symlinkSync(join(root, 'node_modules', name), join(modules, name));

  mkdirSync(join(site, 'pages'));
  writeFileSync(join(site, 'pages/index.html'), '<!DOCTYPE html>\n<html lang="en" data-product="onix">\n<head>\n<title>Onix</title>\n</head>\n<body>\n<main><p><!-- facts: line --></p></main>\n</body>\n</html>\n');
  writeFileSync(join(site, 'pages/facts.ts'), "import type { Brand } from 'underlight/brand';\nexport const facts = { line: (brand: Brand) => brand.words.line };\n");
  writeFileSync(join(site, 'pages/main.ts'), "import { start } from 'underlight/page';\nstart();\ndocument.title = 'a script of its own';\n");
  run('node', join(modules, 'underlight/bin/underlight.js'), 'page', 'pages', 'out');

  const { line } = JSON.parse(readFileSync(join(root, 'brand/words.json'), 'utf8'));
  assert.ok(readFileSync(join(site, 'out/index.html'), 'utf8').includes(`<p>${line}</p>`));
  assert.ok(readFileSync(join(site, 'out/underlight/underlight.js'), 'utf8').includes('a script of its own'));
  assert.ok(existsSync(join(site, 'out/underlight/underlight.css')));
  assert.ok(!existsSync(join(site, 'out/main.ts')));
  assert.throws(() => run('node', join(modules, 'underlight/bin/underlight.js'), 'fly'), /underlight page <folder with pages> <folder to write to>/);
});
