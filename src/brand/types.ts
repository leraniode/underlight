/** What brand/ holds, once it's read. */
export interface Brand {
  tones: Record<string, Colour>;
  neutrals: Record<string, Colour>;
  duets: Record<string, Duet>;
  type: Type;
  motion: Motion;
  look: Look;
  /** What is different in the look of Leraniode's two ribbons. */
  ribbon: Pick<Look, 'fold' | 'lean'>;
  pace: Pace;
  /** How film looks when it covers a whole surface. */
  canvas: Omit<Cut, 'drift'>;
  outlines: Outlines;
  moves: Move[];
  sound: Sound;
  words: Words;
  leraniode: Leraniode;
  products: Record<string, Product>;
  set: FileSet;
  limits: Limits;
}

/** The files metabox has. */
export interface FileSet { product: SetFile[]; leraniode: SetFile[] }
export interface SetFile {
  /** Where it goes. `{id}` is the name of the product's folder. */
  file: string;
  is: string;
  /** In pixels, for a picture that isn't an SVG. */
  size?: [number, number];
}

/** Where something stops being good enough. What each one means is in limits.json. */
export interface Limits {
  contrast: number;
  largeContrast: number;
  /** In px, like `smallest`. */
  large: number;
  smallest: number;
  lost: number;
  redrawn: number;
  stray: number;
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

/** How all film looks. Lengths are on the marks' own 96 grid. */
export interface Look {
  /** How far apart the folds are. */
  fold: number;
  /** How much a fold leans across the strip. */
  lean: number;
  /** How unevenly they are spaced. */
  wave: number;
  /** How dark the film is just before the next fold. */
  shade: number;
  /** How bright the edge of a fold is. */
  light: number;
  /** How much a line sways while it is on its way. */
  bend: number;
}

/** The piece of canvas a mark is cut out of. */
export interface Cut {
  /** Which folds there are. Any number. */
  drift: number;
  turn: number;
  scale: number;
  reach: number;
}

/** Where a mark goes in a product's pictures. All of it is judged by eye, so it's written down and not worked out. */
export interface Pictures {
  canvas: Cut;
  /** In the README header, 1600 by 640: left, top and size of the mark's 96 grid. */
  header: [number, number, number];
  /** How much larger the mark is in the link preview, 1280 by 640. It grows from its own left edge, so it's cut where the cut is clean. */
  preview: number;
  /** In the lockup, 2048 by 1152: the size and top of the mark's 96 grid, and the space to the name. */
  lockup: { size: number; top: number; gap: number };
}

/** How film moves on a page. */
export interface Pace {
  /** How far the folds travel while a piece crosses the screen. */
  travel: number;
  /** In beats. */
  arrive: number;
  become: number;
  dance: number;
}

/** The letters of the heading font, the way a type designer draws them. */
export interface Outlines {
  /** The size all the numbers are for. */
  em: number;
  /** How far the letters may reach above and below the line they stand on. */
  up: number;
  down: number;
  /** How far each letter moves the next one along. */
  wide: Record<string, number>;
  /** For each letter, its contours. The first point is where one starts, then a line is [x, y] and a curve is [arm, arm, end]. */
  glyphs: Record<string, number[][][]>;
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
  /** Where its site is. */
  home: string;
  /** Where metabox keeps the finished pictures. */
  pictures: string;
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
    /** How its sign is made, by the names in src/draw/ways.ts. Without one, each strip is drawn from its start to its end. */
    way?: string;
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
  pictures: Pictures;
  strips: Strips;
}

/** What it takes to draw a product: everything but its files. */
export type Shaped = Omit<Product, 'mark' | 'markSmall' | 'pictures'>;
/** What it takes to draw the swash. */
export type Sheets = Pick<Leraniode, 'duet' | 'outline' | 'sheet'>;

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
