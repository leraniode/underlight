/** A recipe is a list of files and their sizes. What is on each one is in templates.ts. */
import type { Product } from '../brand/types.ts';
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
  product: ({ id, markSmall }: Product): Recipe => ({
    drawings: [
      { file: `svg/${id}-mark.svg`, svg: 'mark' },
      { file: `svg/${id}-mark-white.svg`, svg: 'white' },
      { file: `svg/${id}-mark-black.svg`, svg: 'black' },
      ...(markSmall ? [{ file: `svg/${id}-mark-small.svg`, svg: 'small' }, { file: `svg/${id}-mark-small-white.svg`, svg: 'small-white' }] as const : []),
      { file: `svg/${id}-logo.svg`, svg: 'logo' },
      { file: `svg/${id}-mark-animated.svg`, svg: 'animated' },
      { file: `svg/${id}-lockup.svg`, svg: 'lockup' },
      { file: `svg/${id}-lockup-edge.svg`, svg: 'edge' },
    ],
    pictures: [
      { file: `png/${id}-mark-512.png`, template: 'mark', width: 512, height: 512 },
      { file: `png/${id}-logo-1024.png`, template: 'logo', width: 1024, height: 1024 },
      { file: `png/${id}-lockup-2048.png`, template: 'lockup', width: 2048, height: 1152 },
      { file: `png/${id}-lockup-edge-2400.png`, template: 'edge', width: 2400, height: 900 },
      { file: `png/${id}-readme-header-3200x1280.png`, template: 'header', width: 3200, height: 1280 },
      { file: `png/${id}-social-1280x640.png`, template: 'preview', width: 1280, height: 640 },
    ],
  }),
  /** A new version of a product. */
  release: (_: Product, { version }: Words): Recipe => ({
    drawings: [],
    pictures: [
      { file: `releases/${version}.png`, template: 'release', width: 1600, height: 900 },
      { file: `releases/${version}-square.png`, template: 'square', width: 1080, height: 1080 },
    ],
  }),
};
export type RecipeName = keyof typeof RECIPES;
