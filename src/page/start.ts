/** What runs on every page. The page is already all there: this adds the film. */
import { canFold } from '../draw/index.ts';
import { Backdrop } from './backdrop.ts';
import { Clock } from './clock.ts';
import { crown } from './crown.ts';
import type { Facts } from './facts.ts';
import { inside } from './inside.ts';
import { Look } from './look.ts';
import { Pieces } from './pieces.ts';
import { say } from './say.ts';

/** The parts of a running page, for a page with a script of its own. */
export interface Page { facts: Facts; backdrop: Backdrop; look: Look; pieces: Pieces }

export function start(): Page {
  const facts = JSON.parse(document.querySelector('#underlight')!.textContent!) as Facts, clock = new Clock();
  if (!canFold()) document.documentElement.classList.add('no-folds');
  crown();
  const backdrop = new Backdrop(facts, clock), look = new Look(facts.outlines, backdrop.opened), pieces = new Pieces(facts, clock);
  say(facts.ink, clock);
  inside(on => { look.show(on); pieces.look(on); backdrop.look(on); });
  return { facts, backdrop, look, pieces };
}
