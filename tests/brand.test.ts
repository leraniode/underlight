import assert from 'node:assert/strict';
import { cpSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { duet, load, product } from '../src/brand/index.ts';
import { brandWith, copyOfBrand, root } from './helpers.ts';

const brand = load();

test('a tone has its hex, its numbers and what it was made from', () => {
  assert.deepEqual(brand.tones.violet, {
    name: 'violet', hex: '#a861f2', oklch: [0.6391, 0.2113, 303.5],
    recipe: { light: 64, vibrancy: 92, hue: 304, energy: 1 },
  });
});

test('a duet is its two colours, in the order written', () => {
  assert.deepEqual(duet(brand, 'paragon').colours.map(c => c.name), ['violet', 'pink']);
  assert.deepEqual(duet(brand, 'neutral').colours.map(c => c.name), ['primary', 'secondary']);
});

test('type, motion, moves, sound and words are read', () => {
  assert.deepEqual(brand.type.family.word, ['Leraniode Word']);
  assert.deepEqual(brand.type.family.heading, ['Sora', 'IBM Plex Sans', 'sans-serif']);
  assert.equal(brand.type.size['16'], 16);
  assert.equal(brand.type.line.reading, 1.6);
  assert.equal(brand.type.space['24'], 24);
  assert.equal(brand.type.corner.holding, 6);
  assert.deepEqual(brand.motion.curve.gentle, [0.5, 0, 0.2, 1]);
  assert.equal(brand.motion.time.beat, 400);
  assert.equal(brand.moves.length, 6);
  assert.equal(brand.sound.note.violet, 'A3');
  assert.equal(brand.words.name, 'leraniode');
});

test('the files a product has, and the limits, are facts', () => {
  assert.deepEqual(brand.set.product.find(({ is }) => is === 'header'), { file: 'png/{id}-readme-header-3200x1280.png', is: 'header', size: [3200, 1280] });
  assert.equal(brand.limits.contrast, 4.5);
  assert.equal(brand.limits.smallest, 16);
});

test("the film's look, and how each sign is made, are facts", () => {
  assert.equal(brand.look.fold, 54);
  assert.equal(product(brand, 'lythin').film.way, 'book');
  assert.equal(product(brand, 'x').film.way, undefined);
});

test("a heading's letters have outlines and widths", () => {
  assert.equal(brand.outlines.em, 1000);
  assert.equal(brand.outlines.glyphs.o?.length, 2);
  assert.ok((brand.outlines.wide[' '] ?? 0) > 0);
});

test("Leraniode has a duet, a mark, a word, an outline and a sheet", () => {
  assert.equal(brand.leraniode.duet.name, 'paragon');
  assert.match(brand.leraniode.mark, /^<svg /);
  assert.match(brand.leraniode.word, /^<svg /);
  assert.equal(brand.leraniode.outline[0]?.length, 2);
  assert.equal(brand.leraniode.sheet.n, 502);
});

test('every folder in brand/products is a product', () => {
  assert.deepEqual(Object.keys(brand.products), readdirSync(join(root, 'brand/products')).sort());
});

test('a product has its duet, sign, mark and strips', () => {
  const leritos = product(brand, 'leritos');
  assert.equal(leritos.id, 'leritos');
  assert.equal(leritos.name, 'Leritos');
  assert.equal(leritos.duet, duet(brand, 'ember'));
  assert.equal(leritos.sign, '>_');
  assert.deepEqual(leritos.film.when, [[0, 0.86], [0.12, 1]]);
  assert.match(leritos.mark, /^<svg /);
  assert.equal(leritos.markSmall, undefined);
  assert.equal(leritos.strips.states.length, 2);
  assert.equal(product(brand, 'loafini').line, null);
  assert.match(product(brand, 'wondertone').markSmall ?? '', /^<svg /);
});

test('adding a folder adds a product', t => {
  const dir = copyOfBrand(t);
  cpSync(join(dir, 'products/onix'), join(dir, 'products/another'), { recursive: true });
  assert.equal(product(load(dir), 'another').name, 'Onix');
});

test('asking for a made-up name is refused', () => {
  assert.throws(() => duet(brand, 'embr'), { message: 'There is no duet called "embr". There are: paragon, ember, kiln, grove, moor, glade, tide, current, nocturne, neutral' });
  assert.throws(() => duet(brand, 'toString'), /There is no duet called "toString"/);
  assert.throws(() => product(brand, 'leritoss'), /There is no product called "leritoss"/);
});

const leritos = 'products/leritos/product.json', strips = 'products/leritos/strips.json';
const wrong: [what: string, file: string, change: (json: any) => void, says: string][] = [
  ['a made-up duet', leritos, j => { j.duet = 'embr'; }, 'duet is "embr", and there is no duet called that'],
  ['a missing value', leritos, j => { delete j.film.phase; }, 'film.phase is missing'],
  ['a name nobody reads', leritos, j => { j.lines = 'x'; }, "lines isn't a name used here"],
  ['an empty sign', leritos, j => { j.sign = ''; }, 'sign is "", and should be text'],
  ['a line that is not text', leritos, j => { j.line = 3; }, 'line is 3, and should be text'],
  ['a strip that ends before it starts', leritos, j => { j.film.when[0] = [0.8, 0.2]; }, 'film.when[0] is [0.8,0.2], and should start before it ends'],
  ['a time for each strip', leritos, j => { j.film.when.pop(); }, 'film.when has 1, and should have 2, one for each strip'],
  ['a strip taken in by one that is not there', leritos, j => { j.film.into = [null, [2, 1]]; }, 'film.into[1][0] is 2, and should be the number of another strip'],
  ['a point with the wrong count of numbers', strips, j => { j.states[1][0].p[3].pop(); }, 'states[1][0].p[3] has 5, and should have 6'],
  ['strips that do not pair up', strips, j => { j.states[1].pop(); }, 'states[1] has 1, and should have 2'],
  ['points that do not pair up', strips, j => { j.states[1][0].p.pop(); }, 'states[1][0].p has 96, and should have 97'],
  ['an unknown kind of strip', strips, j => { j.states[0][0].k = 'edge'; }, 'states[0][0].k is "edge", and should be one of: edges, free'],
  ['an order that draws a strip twice', strips, j => { j.order = [0, 0]; }, 'order is [0,0], and should name each strip once'],
  ['a wrong hex', 'colour.json', j => { j.tone.red.$value.hex = '#f0425'; }, 'tone.red.$value.hex is "#f0425", and should be a hex like #020202'],
  ['a hex and numbers that are two colours', 'colour.json', j => { j.tone.red.$value.hex = '#ff0000'; }, 'tone.red.$value.hex is "#ff0000", and should be the colour of its components, #f04254'],
  ['a duet of a tone that is not there', 'colour.json', j => { j.duet.ember.$value[0].color = '{tone.rde}'; }, 'duet.ember.$value[0].color is "{tone.rde}", and there is no colour called that'],
  ['a duet of three', 'colour.json', j => { j.duet.ember.$value.push(j.duet.ember.$value[0]); }, 'duet.ember.$value has 3, and should have 2'],
  ['a curve that bounces', 'motion.json', j => { j.curve.quick.$value[1] = 1.4; }, 'curve.quick.$value[1] is 1.4, and should be a number from 0 to 1'],
  ['a wrong unit', 'motion.json', j => { j.time.beat.$value.unit = 's'; }, 'time.beat.$value.unit is "s", and should be one of: ms'],
  ['a size that is text', 'type.json', j => { j.size['16'].$value.value = '16'; }, 'size.16.$value.value is "16", and should be a number'],
  ['a missing move', 'moves.json', j => { delete j.moves[2].says; }, 'moves[2].says is missing'],
  ['a note for a tone that is not there', 'sound.json', j => { j.note.gold = 'A4'; }, 'note.gold is for a tone that isn\'t in colour.json'],
  ['a note that is not one', 'sound.json', j => { j.phrase[0] = 'H4'; }, 'phrase[0] is "H4", and should be a note like F#4'],
  ['a missing line', 'words.json', j => { delete j.tagline; }, 'tagline is missing'],
  ['a look with a number missing', 'film.json', j => { delete j.look.bend; }, 'look.bend is missing'],
  ['a letter with half a curve', 'fonts/outlines/Sora-600.json', j => { j.glyphs.a[0][1].pop(); }, 'glyphs.a[0][1] has 1, and should have 2 or 6'],
  ['a letter without a width', 'fonts/outlines/Sora-600.json', j => { delete j.wide.a; }, 'wide.a is missing'],
  ['an address that is not one', 'leraniode/leraniode.json', j => { j.home = 'leraniode.org'; }, 'home is "leraniode.org", and should be an https address that ends in /'],
  ['a pace with a number missing', 'film.json', j => { delete j.pace.become; }, 'pace.become is missing'],
  ['a picture without its folds', leritos, j => { delete j.pictures.canvas.drift; }, 'pictures.canvas.drift is missing'],
  ['a header with a number missing', leritos, j => { j.pictures.header.pop(); }, 'pictures.header has 2, and should have 3'],
  ['a ribbon with a number missing', 'film.json', j => { delete j.ribbon.lean; }, 'ribbon.lean is missing'],
  ["a made-up duet for Leraniode", 'leraniode/leraniode.json', j => { j.duet = 'paragn'; }, 'duet is "paragn", and there is no duet called that'],
  ['a triangle with a point that is not there', 'leraniode/sheet.json', j => { j.t[4] = 99999; }, 't[4] is 99999, and should be the number of a point'],
];
for (const [what, file, change, says] of wrong)
  test(`refused, with the file and the name: ${what}`, t => {
    const dir = brandWith(t, file, change);
    assert.throws(() => load(dir), { message: `brand/${file}: ${says}` });
  });

test('a missing file is named', t => {
  const dir = copyOfBrand(t);
  rmSync(join(dir, 'products/onix/mark.svg'));
  assert.throws(() => load(dir), { message: 'brand/products/onix/mark.svg is missing' });
});

test('a file that is not JSON is named', t => {
  const dir = copyOfBrand(t);
  writeFileSync(join(dir, 'words.json'), '{ "name": ');
  assert.throws(() => load(dir), /^Error: brand\/words\.json isn't JSON: /);
});

test('a mark that is not an SVG is named', t => {
  const dir = copyOfBrand(t);
  writeFileSync(join(dir, 'products/onix/mark.svg'), 'hello');
  assert.throws(() => load(dir), { message: "brand/products/onix/mark.svg isn't an SVG" });
});
