/** What this page does beyond being a page: it plays the moves, the notes, and the numbers behind the film. */
import { LOOK, PACE, tuned } from '../../src/brand/plain.ts';
import { start } from '../../src/page/start.ts';
import { still } from '../../src/page/seen.ts';
import { hush, play } from './sound.ts';

const { backdrop, look, pieces } = start();
const all = <T extends HTMLElement>(what: string) => [...document.querySelectorAll<T>(what)], one = <T extends HTMLElement>(what: string) => document.querySelector<T>(what)!;
const see = (element: Element, block: ScrollLogicalPosition = 'center') => element.scrollIntoView({ block, behavior: still.matches ? 'instant' : 'smooth' });

// the moves
for (const button of all('[data-play]')) button.addEventListener('click', () => {
  const canvas = button.closest('li')!.querySelector('canvas');
  if (canvas) pieces.of(canvas).again();
  else if (button.dataset.play === 'unfold') backdrop.again();
  else if (button.dataset.play === 'look') look.again(one('#moving h2'));
  else see(one('#say'), 'start');
  if (button.dataset.play === 'look') see(one('#moving h2'));
});

// copying a colour
for (const button of all('[data-copy]')) button.addEventListener('click', () => void copy(button.dataset.copy!).then(done => {
  const code = button.querySelector('code')!;
  code.textContent = done ? 'Copied' : button.dataset.copy!;
  setTimeout(() => { code.textContent = button.dataset.copy!; }, 1600);
}));
async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// the film, and its numbers
const canvas = one<HTMLCanvasElement>('#tune canvas'), piece = pieces.of(canvas), hand = one<HTMLInputElement>('#t-hand');
const dials = all<HTMLInputElement>('[data-tune]'), said = one('#t-said'), file = one<HTMLTextAreaElement>('#t-file'), changes = one('#t-changes');
const FROM: Record<string, number> = { ...LOOK, ...PACE };
const KEPT = 'underlight-tune';

const tell = (input: HTMLInputElement, digits: number) => { input.parentElement!.querySelector('output')!.textContent = String(Number(Number(input.value).toFixed(digits))); };
const numbers = () => Object.fromEntries(dials.map(dial => [dial.dataset.tune!, Number(dial.value)]));
function use(): void {
  const now = numbers(), other = Object.entries(now).filter(([name, value]) => value !== FROM[name]);
  for (const dial of dials) tell(dial, 2);
  pieces.tune(now);
  changes.textContent = other.map(([name, value]) => `${name}: ${FROM[name]} → ${value}`).join('\n');
  one('#t-save').hidden = !other.length;
  file.hidden = true;
  file.value = tuned(now);
  try { sessionStorage.setItem(KEPT, JSON.stringify(now)); } catch { /* then they last until the page closes */ }
}
for (const dial of dials) dial.addEventListener('input', () => { said.textContent = ''; use(); });
try {
  const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Record<string, number>;
  for (const dial of dials) dial.value = String(kept[dial.dataset.tune!] ?? dial.value);
} catch { /* nothing was kept */ }
use();

const place = (at: number) => { hand.value = String(Math.max(0, at - 1)); tell(hand, 2); };
piece.watch(place);
hand.addEventListener('input', () => { piece.show(1 + Number(hand.value)); });
const turn = () => { piece.show(1); piece.go(2); };
one('#t-play').addEventListener('click', turn);
for (const pick of all('[data-pick]')) pick.addEventListener('click', () => {
  for (const other of all('[data-pick]')) other.ariaPressed = String(other === pick);
  piece.become(pick.dataset.pick!);
  turn();
});
one('#t-reset').addEventListener('click', () => {
  for (const dial of dials) dial.value = String(FROM[dial.dataset.tune!]);
  use();
  said.textContent = 'Back to what is in brand/film.json.';
});
one('#t-copy').addEventListener('click', () => void copy(file.value).then(done => {
  if (done) { said.textContent = 'Copied. Open the file on GitHub, replace all of it, and propose the change.'; return; }
  file.hidden = false;
  file.select();
  said.textContent = 'This browser would not copy it. The whole file is selected below, so you can copy it yourself.';
}));

// the notes. The folds run while they ring
const heard = one('#heard');
for (const button of all('[data-notes]')) button.addEventListener('click', () => {
  const strip = button.querySelector('canvas');
  play(button.dataset.notes!.split(' '), button.dataset.under).then(lasts => {
    heard.textContent = '';
    if (strip) pieces.of(strip).run(lasts);
  }, () => { heard.textContent = 'The sound could not play here.'; });
});
addEventListener('pagehide', hush);
