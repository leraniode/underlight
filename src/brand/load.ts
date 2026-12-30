import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Fact } from './fact.ts';
import { hexOf } from './oklch.ts';
import type { Brand, Colour, Duet, FileSet, Leraniode, Limits, Motion, Move, Outlines, Pictures, Product, Sound, Strip, Strips, Type, Words } from './types.ts';

const here = join(import.meta.dirname, '../../brand');

/** Reads all of brand/. Anything wrong or missing throws, with the file and the name. */
export function load(dir = here): Brand {
  const files = new Files(dir);
  const { tones, neutrals, duets } = readColour(files.json('colour.json')), film = readFilm(files.json('film.json'));
  return {
    tones, neutrals, duets,
    type: readType(files.json('type.json')),
    motion: readMotion(files.json('motion.json')),
    ...film,
    outlines: readOutlines(files.json('fonts/outlines/Sora-600.json')),
    moves: readMoves(files.json('moves.json')),
    sound: readSound(files.json('sound.json'), tones),
    words: readWords(files.json('words.json')),
    leraniode: readLeraniode(files, duets),
    products: Object.fromEntries(files.folders('products').map(id => [id, readProduct(files, id, duets, film.canvas)])),
    set: readSet(files.json('set.json')),
    limits: readLimits(files.json('limits.json')),
  };
}

class Files {
  private readonly dir: string;
  constructor(dir: string) { this.dir = dir; }

  has(file: string): boolean { return existsSync(join(this.dir, file)); }

  folders(folder: string): string[] {
    return readdirSync(join(this.dir, folder), { withFileTypes: true }).filter(f => f.isDirectory()).map(f => f.name).sort();
  }

  text(file: string): string {
    if (!this.has(file)) throw new Error(`brand/${file} is missing`);
    return readFileSync(join(this.dir, file), 'utf8');
  }

  json(file: string): Fact {
    const text = this.text(file);
    try {
      return new Fact(`brand/${file}`, '', JSON.parse(text));
    } catch (error) {
      throw new Error(`brand/${file} isn't JSON: ${(error as Error).message}`);
    }
  }

  svg(file: string): string {
    const text = this.text(file);
    if (!text.startsWith('<svg ')) throw new Error(`brand/${file} isn't an SVG`);
    return text;
  }
}

/** A token's value, once its $type is right. */
function token(fact: Fact, type: string): Fact {
  const { $type, $value } = fact.fields(['$type', '$value'], ['$description']);
  $type.oneOf(type);
  return $value;
}

function measure(fact: Fact, type: 'dimension' | 'duration', unit: string): number {
  const value = token(fact, type).fields(['value', 'unit']);
  value.unit.oneOf(unit);
  return value.value.number(0);
}

function readColour(file: Fact): Pick<Brand, 'tones' | 'neutrals' | 'duets'> {
  const { tone, neutral, duet } = file.fields(['tone', 'duet', 'neutral'], ['$description']);
  const tones = tone.group(readTone), neutrals = neutral.group(readTone);
  const named = new Map<unknown, Colour>();
  for (const [group, colours] of [['tone', tones], ['neutral', neutrals]] as const)
    for (const colour of Object.values(colours)) named.set(`{${group}.${colour.name}}`, colour);

  const stop = (fact: Fact, position: number): Colour => {
    const { color, position: at } = fact.fields(['color', 'position']);
    at.number(position, position);
    const colour = named.get(color.value);
    if (!colour) throw color.wrong(`is ${JSON.stringify(color.value)}, and there is no colour called that`);
    return colour;
  };
  const duets = duet.group((fact, name): Duet => {
    const [first, second] = token(fact, 'gradient').list(2) as [Fact, Fact];
    return { name, colours: [stop(first, 0), stop(second, 1)] };
  });
  return { tones, neutrals, duets };
}

function readTone(fact: Fact, name: string): Colour {
  const { $type, $value, $extensions, $description } = fact.fields(['$type', '$value', '$extensions'], ['$description']);
  $type.oneOf('color');
  const { colorSpace, components, hex } = $value.fields(['colorSpace', 'components', 'hex']);
  colorSpace.oneOf('oklch');
  const [light, chroma, hue] = components.list(3) as [Fact, Fact, Fact];
  const recipe = $extensions.fields(['org.leraniode.wondertone'])['org.leraniode.wondertone'].fields(['light', 'vibrancy', 'hue', 'energy']);
  const oklch: Colour['oklch'] = [light.number(0, 1), chroma.number(0), hue.number(0, 360)];
  const shown = hex.matching(/^#[0-9a-f]{6}$/, 'a hex like #020202'), worked = hexOf(oklch);
  // The components are rounded, so they may land one step away.
  if ([1, 3, 5].some(i => Math.abs(parseInt(shown.slice(i, i + 2), 16) - parseInt(worked.slice(i, i + 2), 16)) > 1))
    throw hex.shouldBe(`the colour of its components, ${worked}`);
  return {
    name,
    hex: shown,
    oklch,
    recipe: { light: recipe.light.number(), vibrancy: recipe.vibrancy.number(), hue: recipe.hue.number(), energy: recipe.energy.number() },
    ...($description && { about: $description.text() }),
  };
}

function readType(file: Fact): Type {
  const { family, size, line, space, corner } = file.fields(['family', 'size', 'line', 'space', 'corner'], ['$description']);
  const px = (fact: Fact) => measure(fact, 'dimension', 'px');
  return {
    family: family.group(fact => {
      const value = token(fact, 'fontFamily');
      return Array.isArray(value.value) ? value.list().map(f => f.text()) : [value.text()];
    }),
    size: size.group(px),
    line: line.group(fact => token(fact, 'number').number(0)),
    space: space.group(px),
    corner: corner.group(px),
  };
}

function readMotion(file: Fact): Motion {
  const { curve, time } = file.fields(['curve', 'time'], ['$description']);
  return {
    // Every number stays from 0 to 1: a curve that goes past its end bounces.
    curve: curve.group(fact => token(fact, 'cubicBezier').list(4).map(n => n.number(0, 1)) as [number, number, number, number]),
    time: time.group(fact => measure(fact, 'duration', 'ms')),
  };
}

function readFilm(file: Fact): Pick<Brand, 'look' | 'ribbon' | 'pace' | 'canvas'> {
  const film = file.fields(['look', 'ribbon', 'pace', 'canvas'], ['$description']), ribbon = film.ribbon.fields(['fold', 'lean']), pace = film.pace.fields(['travel', 'arrive', 'become', 'dance']);
  const canvas = film.canvas.fields(['turn', 'scale', 'reach']), look = film.look.fields(['fold', 'lean', 'wave', 'shade', 'light', 'bend']);
  const number = (fact: Fact) => token(fact, 'number').number(0);
  return {
    look: {
      fold: token(look.fold, 'number').number(1), lean: number(look.lean), wave: number(look.wave),
      shade: number(look.shade), light: number(look.light), bend: number(look.bend),
    },
    ribbon: { fold: token(ribbon.fold, 'number').number(1), lean: number(ribbon.lean) },
    pace: { travel: number(pace.travel), arrive: number(pace.arrive), become: number(pace.become), dance: number(pace.dance) },
    canvas: { turn: number(canvas.turn), scale: number(canvas.scale), reach: number(canvas.reach) },
  };
}

function readOutlines(file: Fact): Outlines {
  const { em, up, down, wide, glyphs } = file.fields(['em', 'up', 'down', 'wide', 'glyphs']);
  const widths = wide.group(f => f.number(0));
  return {
    em: em.number(1), up: up.number(0), down: down.number(0), wide: widths,
    glyphs: glyphs.group((letter, name) => {
      if (!Object.hasOwn(widths, name)) throw new Fact(wide.file, `wide.${name}`, undefined).wrong('is missing');
      return letter.list().map(contour => contour.list().map((step, i) => {
        const numbers = step.list();
        if (numbers.length !== 2 && (i === 0 || numbers.length !== 6)) throw step.wrong(`has ${numbers.length}, and should have ${i ? '2 or 6' : '2'}`);
        return numbers.map(f => f.number());
      }));
    }),
  };
}

function readMoves(file: Fact): Move[] {
  return file.fields(['about', 'moves']).moves.list().map(fact => {
    const move = fact.fields(['name', 'happens', 'says', 'for']);
    return { name: move.name.text(), happens: move.happens.text(), says: move.says.text(), for: move.for.text() };
  });
}

function readSound(file: Fact, tones: Brand['tones']): Sound {
  const sound = file.fields(['about', 'note', 'waiting', 'phrase', 'sign', 'rules', 'open']);
  const note = (fact: Fact) => fact.matching(/^[A-G]#?[0-8]$/, 'a note like F#4');
  return {
    about: sound.about.text(),
    note: sound.note.group((fact, tone) => {
      if (!Object.hasOwn(tones, tone)) throw fact.wrong("is for a tone that isn't in colour.json");
      return note(fact);
    }),
    waiting: sound.waiting.text(),
    phrase: sound.phrase.list().map(note),
    sign: note(sound.sign),
    rules: sound.rules.list().map(f => f.text()),
    open: sound.open.text(),
  };
}

function readWords(file: Fact): Words {
  const words = file.fields(['name', 'line', 'says', 'tagline', 'one']);
  return { name: words.name.text(), line: words.line.text(), says: words.says.text(), tagline: words.tagline.text(), one: words.one.text() };
}

function readSet(file: Fact): FileSet {
  const { product, leraniode } = file.fields(['product', 'leraniode'], ['$description']);
  const files = (list: Fact) => list.list().map(fact => {
    const { file, is, size } = fact.fields(['file', 'is'], ['size']);
    return { file: file.text(), is: is.text(), ...(size && { size: pair(size, 1) }) };
  });
  return { product: files(product), leraniode: files(leraniode) };
}

function readLimits(file: Fact): Limits {
  const limit = file.fields(['contrast', 'largeContrast', 'large', 'smallest', 'lost', 'redrawn', 'stray'], ['$description']);
  const number = (fact: Fact) => token(fact, 'number').number(0), px = (fact: Fact) => measure(fact, 'dimension', 'px');
  return {
    contrast: number(limit.contrast), largeContrast: number(limit.largeContrast), large: px(limit.large), smallest: px(limit.smallest),
    lost: number(limit.lost), redrawn: number(limit.redrawn), stray: number(limit.stray),
  };
}

function readDuet(fact: Fact, duets: Brand['duets']): Duet {
  const name = fact.text();
  const duet = Object.hasOwn(duets, name) ? duets[name] : undefined;
  if (!duet) throw fact.wrong(`is ${JSON.stringify(name)}, and there is no duet called that`);
  return duet;
}

const pair = (fact: Fact, from?: number, to?: number) => fact.list(2).map(n => n.number(from, to)) as [number, number];

function readLeraniode(files: Files, duets: Brand['duets']): Leraniode {
  const { n, p, s, t } = files.json('leraniode/sheet.json').fields(['n', 'p', 's', 't']);
  const points = p.list().map(f => f.number()), count = points.length / 2;
  const { duet, home, pictures } = files.json('leraniode/leraniode.json').fields(['duet', 'home', 'pictures']);
  const address = (fact: Fact) => fact.matching(/^https:\/\/\S+\/$/, 'an https address that ends in /');
  return {
    duet: readDuet(duet, duets),
    home: address(home),
    pictures: address(pictures),
    mark: files.svg('leraniode/mark.svg'),
    markWhite: files.svg('leraniode/mark-white.svg'),
    markBlack: files.svg('leraniode/mark-black.svg'),
    word: files.svg('leraniode/word.svg'),
    wordWhite: files.svg('leraniode/word-white.svg'),
    outline: files.json('leraniode/outline.json').list().map(point => pair(point)),
    sheet: {
      n: n.place(count + 1, 'how many of the points are the edge'),
      p: points,
      s: s.list(points.length, ', two for each point').map(f => f.number()),
      t: t.list().map(f => f.place(count, 'the number of a point')),
    },
  };
}

/** What is right for most marks, until somebody has looked at a new one. */
function readPictures(fact: Fact | undefined, canvas: Brand['canvas']): Pictures {
  const { canvas: cut, header, preview, lockup } = fact?.fields([], ['canvas', 'header', 'preview', 'lockup']) ?? {};
  const own = cut?.fields(['drift'], ['turn', 'scale', 'reach']), at = lockup?.fields(['size', 'top', 'gap']);
  return {
    canvas: {
      drift: own?.drift.number() ?? 0, turn: own?.turn?.number() ?? canvas.turn,
      scale: own?.scale?.number(0.1) ?? canvas.scale, reach: own?.reach?.number(0) ?? canvas.reach,
    },
    header: header ? header.list(3).map(n => n.number()) as Pictures['header'] : [700, -180, 1000],
    preview: preview?.number(1) ?? 1.16,
    lockup: at ? { size: at.size.number(1), top: at.top.number(), gap: at.gap.number(0) } : { size: 320, top: 392, gap: 100 },
  };
}

function readProduct(files: Files, id: string, duets: Brand['duets'], canvas: Brand['canvas']): Product {
  const folder = `products/${id}`, small = `${folder}/mark-small.svg`;
  const strips = readStrips(files.json(`${folder}/strips.json`));
  const count = strips.states[0]?.length ?? 0, each = ', one for each strip';
  const about = files.json(`${folder}/product.json`).fields(['name', 'duet', 'line', 'sign', 'becomes', 'film'], ['pictures']);
  const { phase, when, into, way } = about.film.fields(['phase', 'when'], ['into', 'way']);
  return {
    id,
    name: about.name.text(),
    duet: readDuet(about.duet, duets),
    line: about.line.value === null ? null : about.line.text(),
    sign: about.sign.text(),
    becomes: about.becomes.text(),
    film: {
      ...(way && { way: way.text() }),
      phase: phase.number(0, 1),
      when: when.list(count, each).map(fact => {
        const [from, to] = pair(fact, 0, 1);
        if (from >= to) throw fact.wrong(`is ${JSON.stringify(fact.value)}, and should start before it ends`);
        return [from, to];
      }),
      ...(into && {
        into: into.list(count, each).map((fact, i) => {
          if (fact.value === null) return null;
          const [strip, at] = fact.list(2) as [Fact, Fact], other = 'the number of another strip';
          if (strip.value === i) throw strip.shouldBe(other);
          return [strip.place(count, other), at.number(0, 1)];
        }),
      }),
    },
    mark: files.svg(`${folder}/mark.svg`),
    pictures: readPictures(about.pictures, canvas),
    ...(files.has(small) && { markSmall: files.svg(small) }),
    strips,
  };
}

/** How many numbers a point has, by the kind of its strip. */
const wide = { plain: 3, edges: 4, free: 6 };

function readStrips(file: Fact): Strips {
  const { states, order, late, over } = file.fields(['states'], ['order', 'late', 'over']);
  const all = states.list();
  if (!all[0]) throw states.wrong('has none, and should have at least the sign');
  const count = all[0].list().length;
  let points: number | undefined;
  const strip = (fact: Fact): Strip => {
    const { p, c, k } = fact.fields(['p', 'c'], ['k']);
    const kind = k?.oneOf('edges', 'free');
    const rows = p.list(points);
    points = rows.length;
    return { p: rows.map(row => row.list(wide[kind ?? 'plain']).map(n => n.number())), c: pair(c, 0, 1), ...(kind && { k: kind }) };
  };
  return {
    states: all.map(state => state.list(count).map(strip)),
    ...(order && { order: readOrder(order, count) }),
    ...(late && { late: late.list(count, ', one for each strip').map(f => f.number(0, 1)) }),
    ...(over && { over: over.number(0) }),
  };
}

function readOrder(fact: Fact, count: number): number[] {
  const order = fact.list(count, ', one for each strip').map(f => f.place(count, 'the number of a strip'));
  if (new Set(order).size !== count) throw fact.wrong(`is ${JSON.stringify(fact.value)}, and should name each strip once`);
  return order;
}
