import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { Clock } from '../src/page/clock.ts';

/** A page whose frames come when the test says so. The job is busy for `busy` frames, and `drawn` is the detail of each one. */
function page(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let next: ((now: number) => void) | undefined, now = 1000, busy = 0;
  const own = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = then => { assert.ok(!next, 'two frames were asked for at once'); next = then; return 1; };
  t.after(() => { globalThis.requestAnimationFrame = own; });
  const clock = new Clock(), drawn: number[] = [];
  let redrawn = 0;
  clock.add(() => { drawn.push(clock.detail); return --busy > 0; });
  // a piece that has to be drawn again asks for a frame, as the real ones do
  clock.ondetail(() => { redrawn++; clock.wake(); });
  const frame = (gap: number) => { const then = next; next = undefined; now += gap; then?.(now); return !!then; };
  return {
    clock, drawn, frame,
    move(gaps: number[]) { busy = gaps.length + 1; clock.wake(); frame(16); for (const gap of gaps) frame(gap); },
    rest() { t.mock.timers.tick(1000); let frames = 0; while (frame(16)) if (++frames > 5) assert.fail('it never rests'); return frames; },
    redrawn: () => redrawn,
  };
}
const many = (count: number, gap: number) => Array<number>(count).fill(gap);

test('one slow moment takes no detail away', t => {
  const { drawn, move } = page(t);
  move([16, 16, 390, 16, 16, 300, 16, 16]);
  assert.deepEqual([...new Set(drawn)], [1]);
});

test('a machine that stays slow gets smaller film while it moves', t => {
  const { clock, move } = page(t);
  move(many(60, 55));
  assert.equal(clock.detail, 0.5);
});

test('film is sharp again once the page rests, drawn one more time and then no more', t => {
  const { clock, drawn, move, rest } = page(t);
  move(many(60, 55));
  const before = drawn.length;
  assert.equal(rest(), 1);
  assert.deepEqual(drawn.slice(before), [1]);
  assert.equal(clock.detail, 1);
  assert.equal(rest(), 0);
});

test('it moves small again at once the next time, and comes back sharp again', t => {
  const { clock, drawn, move, rest } = page(t);
  move(many(60, 55));
  rest();
  const before = drawn.length;
  move(many(5, 16));
  assert.deepEqual([...new Set(drawn.slice(before))], [0.5]);
  rest();
  assert.equal(clock.detail, 1);
});

test('a fast machine draws nothing twice', t => {
  const { move, rest, redrawn } = page(t);
  move(many(20, 16));
  assert.equal(rest(), 0);
  assert.equal(redrawn(), 0);
});
