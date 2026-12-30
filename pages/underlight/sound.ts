/**
 * Plays the notes in brand/sound.json as plain tones. Which instruments play them is still being chosen, so these are
 * only the pitches: they start softly and fade, and nothing rings on.
 */
import { BEAT } from '../../src/brand/plain.ts';

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A note like F#4, in Hz. A4 is 440. */
export function pitch(note: string): number {
  const [, letter, sharp, octave] = /^([A-G])(#?)([0-8])$/.exec(note)!;
  return 440 * 2 ** ((STEPS[letter!]! + (sharp ? 1 : 0) + 12 * (Number(octave) + 1) - 69) / 12);
}

/** How far apart notes are and how long one lasts, in beats, and how loud one is. */
const APART = 1.5, LASTS = 4, LOUD = 0.16;

let air: AudioContext | undefined, playing: GainNode | undefined;

/** Plays notes one after another, with a low one under all of them. Answers how long it takes, in ms. */
export async function play(notes: string[], under?: string): Promise<number> {
  air ??= new AudioContext();
  if (air.state !== 'running') await air.resume();
  hush();
  const out = playing = air.createGain(), beat = BEAT / 1000, from = air.currentTime + 0.05, all = ((notes.length - 1) * APART + LASTS) * beat;
  out.connect(air.destination);
  const sound = (note: string, start: number, lasts: number, loud: number) => {
    const tone = new OscillatorNode(air!, { type: 'triangle', frequency: pitch(note) }), gain = new GainNode(air!, { gain: 0 }), soft = new BiquadFilterNode(air!, { type: 'lowpass', frequency: pitch(note) * 3 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(loud, start + 0.12);
    gain.gain.setTargetAtTime(0, start + 0.2, lasts / 4);
    tone.connect(soft).connect(gain).connect(out);
    tone.start(start);
    tone.stop(start + lasts);
  };
  notes.forEach((note, i) => sound(note, from + i * APART * beat, LASTS * beat, LOUD));
  if (under) sound(under, from, all, LOUD * 1.6);
  return all * 1000;
}

/** One sound at a time. */
export function hush(): void {
  if (!air || !playing) return;
  playing.gain.setTargetAtTime(0, air.currentTime, 0.03);
  playing = undefined;
}
