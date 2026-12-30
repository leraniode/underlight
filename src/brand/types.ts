/** What brand/ holds, once it's read. */
export interface Brand {
  tones: Record<string, Colour>;
  neutrals: Record<string, Colour>;
  duets: Record<string, Duet>;
  type: Type;
  motion: Motion;
  moves: Move[];
  sound: Sound;
  words: Words;
  leraniode: Leraniode;
  products: Record<string, Product>;
}

export interface Colour {
  name: string;
  /** The colour everybody sees. */
  hex: string;
  /** Lightness, chroma and hue, worked out from the hex. */
  oklch: [number, number, number];
  /** The four numbers Wondertone made it from. */
  recipe: { light: number; vibrancy: number; hue: number; energy: number };
  /** What it's for. */
  about?: string;
}

export interface Duet {
  name: string;
  /** Top left first, bottom right second. */
  colours: [Colour, Colour];
}

/** Sizes, spaces and corners are in px. */
export interface Type {
  family: Record<string, string[]>;
  size: Record<string, number>;
  line: Record<string, number>;
  space: Record<string, number>;
  corner: Record<string, number>;
}

export interface Motion {
  /** The four numbers of a cubic-bezier. */
  curve: Record<string, [number, number, number, number]>;
  /** In ms. */
  time: Record<string, number>;
}

export interface Move { name: string; happens: string; says: string; for: string }

export interface Sound {
  about: string;
  /** Tone to note. */
  note: Record<string, string>;
  waiting: string;
  phrase: string[];
  sign: string;
  rules: string[];
  open: string;
}

export interface Words { name: string; line: string; says: string; tagline: string; one: string }

export interface Leraniode {
  duet: Duet;
  /** SVG, as text. */
  mark: string;
  markWhite: string;
  markBlack: string;
  word: string;
  wordWhite: string;
  /** The mark's edge, as points. */
  outline: [number, number][];
  sheet: Sheet;
}

/** The mark as one whole sheet of film. */
export interface Sheet {
  /** How many of the points are the edge. They come first. */
  n: number;
  /** x and y of each point, in ten thousandths of its size. */
  p: number[];
  /** How far along the sheet and how deep each point is, in millionths. */
  s: number[];
  /** Triangles, as three places in the list of points. */
  t: number[];
}

export interface Product {
  /** The name of its folder. */
  id: string;
  name: string;
  duet: Duet;
  line: string | null;
  sign: string;
  becomes: string;
  film: {
    /** Where the folds sit. */
    phase: number;
    /** The part of the way each strip travels in. */
    when: [number, number][];
    /** For each strip: the strip that takes it in, and where along that one. */
    into?: ([number, number] | null)[];
  };
  /** SVG, as text. This is the truth. */
  mark: string;
  markSmall?: string;
  strips: Strips;
}

export interface Strips {
  /** The sign first, the mark last. Every state has the same strips. */
  states: Strip[][];
  /** Which strip is drawn first, when it isn't the first one. */
  order?: number[];
  /** Strips that only come out on the way, marked 1. */
  late?: number[];
  /** How far a closed line runs over its own start. */
  over?: number;
}

export interface Strip {
  /**
   * Points on the mark's 96 grid. A plain strip is x, y, width. `edges` is x, y and the
   * two edges across. `free` is x, y and both edges, along and across.
   */
  p: number[][];
  /** How round each end is. */
  c: [number, number];
  k?: 'edges' | 'free';
}
