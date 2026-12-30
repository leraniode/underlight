import type { Outlines } from '../brand/types.ts';
import { limit } from './numbers.ts';
import type { Surface } from './surface.ts';

export interface LettersAt {
  /** 0 is the outline with its points, 1 is the filled letters. */
  at: number;
  /** Where the line the letters stand on starts, and their size. */
  x: number;
  y: number;
  size: number;
  /** What the letters are filled with. The outline has it too. */
  ink: string | CanvasGradient;
  /** The arms that bend the curves, and the points at their ends. */
  arms: string;
  /** What is behind the letters. The points at the ends of arms are open, and show it. */
  ground: string;
}

/** SVG paths, in the size and place they were asked for. */
export interface Drawn {
  outline: string;
  arms: string;
  /** Points on the outline, square. */
  on: string;
  /** Points at the ends of arms, round. */
  off: string;
  letters: number;
  points: number;
}

export interface Letters {
  /** How wide the words are at size 1. */
  width: number;
  /** `places` says where each letter starts, for a page that has already set the words. */
  paths(to: { x: number; y: number; size: number; places?: { x: number; y: number }[] }): Drawn;
  draw(surface: Surface, to: LettersAt): void;
}

/** Under this size the arms would only be clutter. */
const ARMS = 44;

/** A heading as the outline its letters are drawn with, then filled. */
export function letters(font: Outlines, text: string): Letters {
  const each = [...text].map(letter => {
    const wide = Object.hasOwn(font.wide, letter) ? font.wide[letter] : undefined;
    if (wide === undefined) throw new Error(`There is no outline for "${letter}"`);
    return { wide, contours: font.glyphs[letter] ?? [] };
  });

  const paths: Letters['paths'] = ({ x, y, size, places }) => {
    const z = size / font.em, dot = size > 46 ? 2.1 : 1.35, bent = size >= ARMS;
    const drawn: Drawn = { outline: '', arms: '', on: '', off: '', letters: 0, points: 0 };
    const f = (n: number) => +n.toFixed(2);
    let along = 0;
    each.forEach(({ wide, contours }, i) => {
      const place = places?.[i] ?? { x: x + along * z, y };
      along += wide;
      if (contours.length) drawn.letters++;
      for (const contour of contours) {
        const steps = contour.map(step => step.map((v, axis) => axis % 2 ? place.y - v * z : place.x + v * z));
        const [startX, startY] = steps[0] as [number, number];
        const on: [number, number][] = [[startX, startY]], off: [number, number][] = [];
        let at: [number, number] = [startX, startY];
        drawn.outline += `M${f(startX)} ${f(startY)}`;
        for (const step of steps.slice(1)) {
          if (step.length === 2) {
            drawn.outline += `L${step.map(f).join(' ')}`;
            at = step as [number, number];
          } else {
            const [ax, ay, bx, by, ex, ey] = step as [number, number, number, number, number, number];
            drawn.outline += `C${step.map(f).join(' ')}`;
            if (bent) drawn.arms += `M${f(at[0])} ${f(at[1])}L${f(ax)} ${f(ay)}M${f(bx)} ${f(by)}L${f(ex)} ${f(ey)}`;
            off.push([ax, ay], [bx, by]);
            at = [ex, ey];
          }
          if (Math.hypot(at[0] - startX, at[1] - startY) > 0.01) on.push(at);
        }
        drawn.outline += 'Z';
        for (const [px, py] of on) drawn.on += `M${f(px - dot)} ${f(py - dot)}h${2 * dot}v${2 * dot}h${-2 * dot}z`;
        if (bent) for (const [px, py] of off) drawn.off += `M${f(px - dot)} ${f(py)}a${dot} ${dot} 0 1 0 ${2 * dot} 0a${dot} ${dot} 0 1 0 ${-2 * dot} 0`;
        drawn.points += on.length + (bent ? off.length : 0);
      }
    });
    return drawn;
  };

  return {
    width: each.reduce((sum, { wide }) => sum + wide, 0) / font.em,
    paths,
    draw(surface, { at, x, y, size, ink, arms, ground }) {
      const full = limit(at), drawn = paths({ x, y, size }), outline = new Path2D(drawn.outline), before = surface.globalAlpha;
      surface.save();
      surface.fillStyle = surface.strokeStyle = ink;
      if (full > 0) { surface.globalAlpha = before * full; surface.fill(outline); }
      if (full < 1) {
        surface.globalAlpha = before * (1 - full);
        surface.lineWidth = 0.8;
        surface.strokeStyle = arms;
        surface.stroke(new Path2D(drawn.arms));
        surface.lineWidth = 1.1;
        surface.strokeStyle = ink;
        surface.stroke(outline);
        surface.fill(new Path2D(drawn.on));
        const off = new Path2D(drawn.off);
        surface.lineWidth = 1;
        surface.fillStyle = ground;
        surface.strokeStyle = arms;
        surface.fill(off);
        surface.stroke(off);
      }
      surface.restore();
    },
  };
}
