/** What the page says that is written down in brand/. It runs when the page is built. */
import type { Brand, Colour, Duet } from '../../src/brand/types.ts';

const title = (name: string) => name[0]!.toUpperCase() + name.slice(1);
/** None of our fonts has the sign for sharp, so it's written out. */
const note = (name: string) => name.replace('#', ' sharp ');

const light = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((all, v, i) => all + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string) => ((Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)).toFixed(1);

const swatches = (colours: Colour[], say: (colour: Colour) => string) => `<ul class="swatches">${colours.map(colour =>
  `<li><button type="button" data-copy="${colour.hex}"><i style="background:${colour.hex}"></i><b>${colour.name}</b> <code>${colour.hex}</code> <small>${say(colour)}</small></button></li>`).join('')}</ul>`;

const wearers = (brand: Brand, duet: Duet) => [...brand.leraniode.duet.name === duet.name ? ['Leraniode'] : [], ...Object.values(brand.products).filter(p => p.duet.name === duet.name).map(p => p.name)].join(', ');

/** The six moves, each with something that does it. */
const STAGES: Record<string, string> = {
  dance: '<canvas data-move="dance"></canvas>',
  arrive: '<canvas data-film="onix" data-move="arrive"></canvas>',
  become: '<canvas data-film="imnetia" data-move="become"></canvas>',
};

/** The sliders. What they start at is in brand/film.json. */
const LOOKS = [
  ['fold', 'Folds', 'close together to far apart', 14, 90, 1],
  ['lean', 'Lean', 'straight across to slanted', 0, 0.7, 0.01],
  ['wave', 'Unevenness', 'regular to loose', 0, 1, 0.01],
  ['shade', 'Shade', 'deep to soft', 0, 0.6, 0.01],
  ['light', 'Light on a fold', 'none to bright', 0, 1, 0.01],
  ['bend', 'Sway on the way', 'none to a lot', 0, 0.5, 0.01],
  ['travel', 'Travel as you scroll', 'still to far', 0, 2, 0.05],
  ['become', 'Beats from sign to mark', 'short to long', 2, 12, 0.5],
] as const;

export const facts: Record<string, (brand: Brand) => string> = {
  mark: ({ leraniode }) => leraniode.mark.replace('<svg', '<svg role="img" aria-label="The Leraniode mark"'),
  tones: brand => swatches(Object.values(brand.tones), colour => `${contrast(colour.hex, brand.neutrals.page!.hex)} to 1 on this black`),
  neutrals: brand => swatches(Object.values(brand.neutrals), colour => colour.about ?? ''),
  duets: brand => `<ul class="duets">${Object.values(brand.duets).filter(duet => duet.colours.every(colour => Object.hasOwn(brand.tones, colour.name))).map(duet =>
    `<li><canvas data-film="strip" data-duet="${duet.name}" aria-hidden="true"></canvas><b>${title(duet.name)}</b> <span class="soft">${duet.colours.map(c => c.name).join(' and ')}${wearers(brand, duet) && `. ${wearers(brand, duet)}`}</span></li>`).join('')}</ul>`,
  products: brand => `<ul class="marks">${Object.values(brand.products).map(p =>
    `<li><button type="button" aria-label="${p.name}: turn its mark into its sign and back"><canvas data-film="${p.id}"></canvas></button><h3>${p.name}</h3><p class="note">${p.becomes}</p></li>`).join('')}</ul>`,
  moves: brand => `<ul class="moves">${brand.moves.map(move => {
    const id = move.name.split(' ')[0]!.toLowerCase(), stage = STAGES[id] ?? '';
    return `<li${stage && ' class="shown"'}><div><h3>${move.name}</h3><p>${move.happens}.</p><p class="soft">${move.says}. ${move.for}.</p><p><button class="play" type="button" data-play="${id}" aria-label="Play ${move.name}">Play</button></p></div>${stage}</li>`;
  }).join('')}</ul>`,
  says: brand => brand.words.says.replace(/\.$/, '').split(/,\s*(?:and )?/).map(line => `<h2>${title(line)}.</h2>`).join('\n'),
  picks: brand => Object.values(brand.products).map(p =>
    `<button type="button" data-pick="${p.id}" aria-pressed="${p.id === 'imnetia'}" aria-label="${p.name}"><code>${p.sign.replaceAll('<', '&lt;')}</code></button>`).join(''),
  dials: brand => LOOKS.map(([key, name, says, min, max, step]) =>
    `<div class="dial"><label for="t-${key}">${name} <small>${says}</small></label><output for="t-${key}"></output><input id="t-${key}" data-tune="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${{ ...brand.look, ...brand.pace }[key]}"></div>`).join(''),
  notes: brand => `<ul class="notes">${Object.values(brand.duets).flatMap(duet => {
    const notes = duet.colours.map(colour => brand.sound.note[colour.name]);
    if (notes.includes(undefined) || !wearers(brand, duet)) return [];
    return [`<li><button type="button" data-notes="${notes.join(' ')}"><canvas data-film="strip" data-duet="${duet.name}" aria-hidden="true"></canvas><b>${title(duet.name)}</b> <code>${notes.map(n => note(n!)).join(', ')}</code> <span class="soft">${wearers(brand, duet)}</span></button></li>`];
  }).join('')}</ul>`,
  phrase: ({ sound }) => `<p>Four notes come down: <code>${sound.phrase.map(note).join(', ')}</code>. Under them is one low <code>${note(sound.sign)}</code>, which is Leraniode signing its name.</p>
    <p class="acts"><button class="act quiet" type="button" data-notes="${sound.phrase.join(' ')}" data-under="${sound.sign}">Hear it</button></p>`,
  sound: ({ sound }) => sound.rules.map(rule => `<li>${rule}</li>`).join(''),
  about: ({ sound }) => sound.about,
  open: ({ sound }) => sound.open,
  sizes: ({ type }) => Object.values(type.size).join(', '),
  spaces: ({ type }) => Object.values(type.space).join(', '),
};
