import { posix } from 'node:path';

/** What each part may read. The drawing is in docs/DESIGN.md. */
const reads: Record<string, string[]> = {
  brand: [],
  draw: ['brand'],
  page: ['draw', 'brand'],
  kit: ['draw', 'brand'],
  check: ['brand'],
};

const imports = [
  /(?:^|;)\s*(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /(?:^|;)\s*import\s*['"]([^'"]+)['"]/gm,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*[,)]/g,
];

/** What's wrong with the imports of one file. `file` is its path inside src. */
export function wrongImports(file: string, code: string): string[] {
  const part = file.split('/')[0] ?? '', may = reads[part];
  if (!may) return [`src/${file} isn't in one of the parts: ${Object.keys(reads).join(', ')}`];
  const wrong: string[] = [];
  for (const [, from = ''] of imports.flatMap(pattern => [...code.matchAll(pattern)])) {
    if (!from.startsWith('.')) continue;
    const to = posix.join(posix.dirname(file), from), other = to.split('/')[0] ?? '';
    if (to.startsWith('../brand/')) {
      if (part !== 'brand') wrong.push(`src/${file} imports ${from}, which only brand may read`);
    } else if (other === '..') wrong.push(`src/${file} imports ${from}, which is outside src`);
    else if (other !== part && !may.includes(other)) wrong.push(`src/${file} imports ${from}, and ${part} may not read ${other}`);
  }
  if (/\bimport\s*\(\s*(?!['"\s])/.test(code)) wrong.push(`src/${file} has an import() that isn't plain text, so nobody can tell what it reads`);
  return wrong;
}
