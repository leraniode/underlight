import type { Brand, Duet, Product } from './types.ts';

function named<T>(what: string, group: Record<string, T>, name: string): T {
  const found = Object.hasOwn(group, name) ? group[name] : undefined;
  if (found === undefined) throw new Error(`There is no ${what} called "${name}". There are: ${Object.keys(group).join(', ')}`);
  return found;
}

/** A duet by its name. A made-up name is refused. */
export const duet = (brand: Pick<Brand, 'duets'>, name: string): Duet => named('duet', brand.duets, name);

/** A product by the name of its folder. A made-up name is refused. */
export const product = (brand: Pick<Brand, 'products'>, name: string): Product => named('product', brand.products, name);
