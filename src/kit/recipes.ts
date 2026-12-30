/** A recipe is a list of files and their sizes. What is on each one is in templates.ts, and a product's own list is in brand/set.json. */
import type { Brand, Product } from '../brand/types.ts';
import type { TemplateName, Words } from './templates.ts';

export interface Picture {
  /** Where it goes in the product's folder. */
  file: string;
  template: TemplateName;
  /** In pixels. A template has a size of its own, and is photographed so it comes out at this one. */
  width: number;
  height: number;
}
/** An SVG file, or a template that can also be one. */
export interface Drawing { file: string; svg: 'mark' | 'white' | 'black' | 'small' | 'small-white' | 'logo' | 'animated' | 'lockup' | 'edge' }
export interface Recipe { drawings: Drawing[]; pictures: Picture[] }

export const RECIPES = {
  /** Everything a product shows itself with. */
  product: ({ set }: Brand, { id, markSmall }: Product): Recipe => {
    const files = set.product.filter(({ is }) => markSmall || !is.startsWith('small')).map(each => ({ ...each, file: each.file.replace('{id}', id) }));
    return {
      drawings: files.filter(({ size }) => !size).map(({ file, is }) => ({ file, svg: is as Drawing['svg'] })),
      pictures: files.flatMap(({ file, is, size }) => size ? [{ file, template: is as TemplateName, width: size[0], height: size[1] }] : []),
    };
  },
  /** A new version of a product. */
  release: (_: Brand, __: Product, { version }: Words): Recipe => ({
    drawings: [],
    pictures: [
      { file: `releases/${version}.png`, template: 'release', width: 1600, height: 900 },
      { file: `releases/${version}-square.png`, template: 'square', width: 1080, height: 1080 },
    ],
  }),
};
export type RecipeName = keyof typeof RECIPES;
