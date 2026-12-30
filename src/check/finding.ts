import type { Brand, Colour, Duet, Product } from '../brand/types.ts';

/** One thing that's wrong. */
export interface Finding {
  /** From the top of the folder that was checked. */
  file: string;
  found: string;
  expected: string;
}

/** The product a file is about: the folder it's in, or else the start of its name. */
export function about(brand: Brand, file: string): Product | undefined {
  const parts = file.split('/'), name = parts.at(-1)!;
  return Object.values(brand.products).find(({ id }) => (parts.length > 1 && parts[0] === id) || name.startsWith(`${id}-`) || name.startsWith(`${id}.`));
}

const colour = ({ hex, name }: Colour) => `${hex} (${name})`;
/** "Lythin's duet, glade: #24a65a (green) or #1ba09a (cyan)" */
export const duetOf = ({ name, duet }: { name: string; duet: Duet }) => `${name}'s duet, ${duet.name}: ${duet.colours.map(colour).join(' or ')}`;
