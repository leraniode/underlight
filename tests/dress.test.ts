import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../src/brand/index.ts';
import { dress } from '../src/page/dress.ts';

const brand = load();
const page = (body: string, attributes = '', head = '') => `<!DOCTYPE html>\n<html lang="en"${attributes}>\n<head>${head}</head>\n<body>\n${body}\n</body>\n</html>\n`;
const plain = '<main><section class="scene"><h1>Hello</h1></section></main>';
const has = (html: string, ...parts: (string | RegExp)[]) => {
  for (const part of parts) assert.ok(typeof part === 'string' ? html.includes(part) : part.test(html), `no ${part} in:\n${html.slice(0, 3000)}`);
};

for (const p of Object.values(brand.products))
  test(`one word dresses a page as ${p.name}`, () => {
    const html = dress(page(plain, ` data-product="${p.id}"`), brand);
    has(html, `data-duet="${p.duet.name}"`, `<title>${p.name}</title>`, `<span class="own">${p.name}</span>`, `content="${brand.leraniode.pictures}${p.id}/png/${p.id}-readme-header-3200x1280.png"`);
    // the tab icon is the mark itself
    const icon = decodeURIComponent(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/.exec(html)![1]!);
    assert.equal(icon, (p.markSmall ?? p.mark).trim());
    has(html, `href="${brand.leraniode.home}"`);
  });

test("without the word it is Leraniode's own page", () => {
  const html = dress(page(plain), brand);
  has(html, 'data-duet="paragon"', '<title>Leraniode</title>', '<span class="word">leraniode</span>');
  assert.doesNotMatch(html, /class="own"/);
});

test('what the page says about itself stays', () => {
  const html = dress(page(plain, ' data-product="onix"', '<title>Docs</title><meta name="description" content="How to start">'), brand);
  has(html, '<title>Docs, Onix</title>', 'property="og:title" content="Docs, Onix"', 'property="og:description" content="How to start"');
  assert.equal(html.match(/name="description"/g)?.length, 1);
});

test('its pages go in the crown, once', () => {
  const html = dress(page(`<nav><a href="/docs">Docs</a></nav>${plain}`), brand);
  assert.equal(html.match(/href="\/docs"/g)?.length, 1);
  has(html, /<header class="crown"[^>]*>[^]*href="\/docs"[^]*<\/header>/);
});

test('film has a picture and a name before any script runs', () => {
  const html = dress(page('<main><canvas data-film="leritos" data-move="arrive become"></canvas></main>'), brand);
  has(html, /<canvas [^>]*role="img"[^>]*aria-label="Leritos"/, /<canvas [^>]*style="--still:url\(/);
});

test('a page only carries the products it draws', () => {
  const facts = (html: string) => JSON.parse(/<script type="application\/json" id="underlight">([^<]*)</.exec(html)![1]!);
  assert.deepEqual(facts(dress(page(plain), brand)).products, {});
  assert.deepEqual(Object.keys(facts(dress(page('<main><canvas data-film="onix"></canvas></main>'), brand)).products), ['onix']);
});

test('a strip of film in a duet carries that duet', () => {
  const html = dress(page('<main><canvas data-film="strip" data-duet="tide"></canvas></main>'), brand);
  const facts = JSON.parse(/<script type="application\/json" id="underlight">([^<]*)</.exec(html)![1]!);
  assert.deepEqual(Object.keys(facts.duets), ['tide']);
  assert.deepEqual(facts.products, {});
  has(html, 'aria-label="A strip of film in tide"');
});

test('facts are written into a page by name', () => {
  const html = dress(page('<main><p><!-- facts: line --></p></main>'), brand, { facts: { line: b => b.words.line } });
  has(html, `<p>${brand.words.line}</p>`);
  assert.throws(() => dress(page('<main><!-- facts: nope --></main>'), brand, { facts: { line: () => '' } }), /^Error: There are no facts called "nope"\. There are: line$/);
});

test('code in a page is left alone', () => {
  const code = '<script>const a = "<canvas data-film=nothing>";</script><!-- <canvas data-film="nothing"> -->';
  has(dress(page(plain + code), brand), code);
});

for (const [what, html, message] of [
  ['a made-up product', page(plain, ' data-product="nope"'), /^Error: There is no product called "nope"/],
  ['a made-up duet', page('<main><section data-duet="nope"></section></main>'), /^Error: There is no duet called "nope"/],
  ['a made-up film', page('<main><canvas data-film="nope"></canvas></main>'), /^Error: There is no product called "nope"/],
  ['a move that is not on the list', page('<main><h1 data-move="spin">Hi</h1></main>'), /^Error: There is no move called "spin"\. There are: dance, look, say, unfold, arrive, become$/],
  ["Dance on a product's page", page('<main><canvas data-move="dance"></canvas></main>', ' data-product="onix"'), /^Error: Dance is for Leraniode only/],
  ['film that moves like words', page('<main><canvas data-film="onix" data-move="say"></canvas></main>'), /^Error: <canvas> can't do the move "say"/],
  ['words that move like film', page('<main><h1 data-move="become">Hi</h1></main>'), /^Error: <h1> can't do the move "become"/],
  ['arriving without a product', page('<main><canvas data-move="arrive"></canvas></main>'), /^Error: A canvas that moves needs data-film/],
  ['a strip without a duet', page('<main><canvas data-film="strip"></canvas></main>'), /^Error: A strip of film needs data-duet/],
  ['a page without <main>', page('<h1>Hi</h1>'), /^Error: The page has no <main>/],
] as const) test(`refused: ${what}`, () => { assert.throws(() => dress(html, brand), message); });
