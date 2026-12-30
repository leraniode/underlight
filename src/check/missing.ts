/** Files that should be there. */
import { posix } from 'node:path';
import type { Brand, SetFile } from '../brand/types.ts';
import type { Finding } from './finding.ts';

/** The files a folder like metabox has, each with the mark it's about. A folder without products has none. */
export function should(brand: Brand, files: Set<string>): (SetFile & { product?: string })[] {
  const ids = Object.keys(brand.products);
  if (![...files].some(file => ids.some(id => file.startsWith(`${id}/svg/`)))) return [];
  return [
    ...ids.flatMap(id => brand.set.product.filter(({ is }) => brand.products[id]!.markSmall || !is.startsWith('small')).map(each => ({ ...each, file: each.file.replace('{id}', id), product: id })))
      .map(each => ({ ...each, file: posix.join(each.product, each.file) })),
    ...brand.set.leraniode,
  ];
}

export const missing = (brand: Brand, files: Set<string>): Finding[] => should(brand, files).filter(({ file }) => !files.has(file))
  .map(({ file, product }) => ({ file, found: 'nothing', expected: product ? 'a file, which the kit makes' : 'a file' }));

/** Links from one file to another in the same folder. */
export function wrongLinks(file: string, text: string, files: Set<string>): Finding[] {
  const plain = file.endsWith('.md') ? text.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '') : text;
  const links = [...plain.matchAll(/(?<![\w-])(?:src|href)\s*=\s*"([^"]*)"/g), ...(file.endsWith('.md') ? plain.matchAll(/\]\(\s*(?:<([^>]*)>|([^\s)]+))/g) : [])].map(([, a, b]) => (a ?? b ?? '').trim());
  const folders = new Set([...files].flatMap(each => each.split('/').slice(0, -1).map((_, i, all) => all.slice(0, i + 1).join('/'))));
  return [...new Set(links)].filter(link => {
    if (!link || /^([a-z][\w+.-]*:|\/|#)/i.test(link)) return false;
    let path = link.replace(/[?#].*$/, '');
    try { path = decodeURIComponent(path); } catch { /* it isn't encoded, so it's what it says */ }
    const to = posix.join(posix.dirname(file), path).replace(/\/$/, '');
    return to !== '.' && !to.startsWith('..') && !files.has(to) && !folders.has(to);
  }).map(link => ({ file, found: `a link to ${link}`, expected: "a file that's there" }));
}
