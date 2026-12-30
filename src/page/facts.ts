import type { Colour, Duet, Outlines, Shaped, Sheets } from '../brand/types.ts';

/** The part of the brand one page needs. dress() writes it into the page, and the script reads it. */
export interface Facts {
  /** The colour of words. */
  ink: Colour;
  /** What the page wears. */
  duet: Duet;
  outlines: Outlines;
  leraniode: Pick<Sheets, 'duet'> & Partial<Sheets>;
  /** The duets of its strips of film. */
  duets: Record<string, Duet>;
  products: Record<string, Shaped>;
}
