/** Fonts, and words in an SVG. */
import type { Brand } from '../brand/types.ts';
import { withoutData } from './colour.ts';
import type { Finding } from './finding.ts';

const ANY = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|math|emoji|inherit|initial|unset|-apple-system|blinkmacsystemfont)$/i;

export function wrongFonts(brand: Brand, file: string, text: string): Finding[] {
  const all = withoutData(text).replaceAll('&quot;', "'").replaceAll('&amp;', '&'), used = new Set<string>();
  const list = (names: string) => names.split(',').map(name => name.trim().replace(/^["']|["']$/g, '').replace(/\s*!important$/, '')).forEach(name => name && !/^var\(|[(){}<>]/.test(name) && used.add(name));
  // Google's address for fonts has their names in it
  for (const [address] of all.matchAll(/fonts\.googleapis\.com\/[^"')\s]+/g)) for (const [, name = ''] of address.matchAll(/family=([^:&]+)/g)) used.add(decodeURIComponent(name.replaceAll('+', ' ')));
  for (const [, names = ''] of all.matchAll(/font-family\s*:\s*((?:"[^"<>]*"|'[^'<>]*'|[^;}<>"'])+)/gi)) list(names);
  for (const [, names = ''] of all.matchAll(/font-family\s*=\s*"([^"]+)"/gi)) list(names);
  for (const [, names = ''] of all.matchAll(/(?<![\w-])font\s*:[^;}<>"']*?[\d.]+(?:px|r?em|pt|%|v[wh])(?:\s*\/\s*[\w.%]+)?\s+((?:"[^"<>]*"|'[^'<>]*'|[^;}<>"'])+)/gi)) list(names);
  const ours = [...new Set(Object.values(brand.type.family).flat())].filter(name => !ANY.test(name));
  const expected = `${ours.slice(0, -1).join(', ')} or ${ours.at(-1)}`;
  return [...used].filter(name => !ANY.test(name) && !ours.some(our => our.toLowerCase() === name.toLowerCase())).map(name => ({ file, found: `the font ${name}`, expected }));
}

export const wrongText = (file: string, text: string): Finding[] => [...text.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(([, words = '']) => ({
  file, found: `the text "${words.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()}"`, expected: 'outlines, so it looks the same without the font',
}));
