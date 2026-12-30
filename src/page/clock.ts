/** Answers whether it needs the next frame too. `now` is in ms, and `passed` is how long ago the last frame was. */
export type Job = (now: number, passed: number) => boolean;

/** How long frames may usually take before the film is drawn smaller, in ms, and how small it may get. */
const SLOW = 36, SMALLEST = 0.5;
/** One frame counts for no more than this, in ms: a page that is loading stops for a moment, and that isn't a slow machine. */
const MOST = 60;
/** How long nothing has moved before the film is drawn sharp again, in ms. */
const REST = 120;

/** One clock runs the page. It wakes when something changes, and stops when nobody needs another frame. */
export class Clock {
  /** Less while it moves on a machine that can't keep up: the film gets smaller, not slower. At rest it's always 1. */
  detail = 1;
  private readonly jobs = new Set<Job>();
  private asked = false;
  private last = 0;
  private usual = 16;
  /** The detail this machine can move at. */
  private moving = 1;
  private sharp = false;
  private rest: ReturnType<typeof setTimeout> | undefined;
  private readonly changed = new Set<() => void>();

  add(job: Job): void { this.jobs.add(job); }
  /** Called when the film has to be drawn at another detail. */
  ondetail(then: () => void): void { this.changed.add(then); }

  wake(): void {
    if (this.asked) return;
    this.asked = true;
    requestAnimationFrame(now => this.tick(now));
  }

  private tick(now: number): void {
    this.asked = false;
    const gap = this.last ? now - this.last : 0, passed = gap ? Math.min(60, gap) : 16;
    // a very long gap is a page that was hidden, not a slow one
    if (gap && gap < 400) this.usual = this.usual * 0.9 + Math.min(gap, MOST) * 0.1;
    if (this.usual > SLOW && this.moving > SMALLEST) {
      this.moving = Math.max(SMALLEST, this.moving * 0.8);
      this.usual = 16;
    }
    clearTimeout(this.rest);
    this.be(this.sharp ? 1 : this.moving);
    this.sharp = false;
    let more = false;
    for (const job of this.jobs) if (job(now, passed)) more = true;
    this.last = more ? now : 0;
    if (more) this.wake();
    else if (this.detail < 1) this.rest = setTimeout(() => { this.sharp = true; this.wake(); }, REST);
  }

  private be(detail: number): void {
    if (detail === this.detail) return;
    this.detail = detail;
    // they ask for a frame, and this is that frame
    this.asked = true;
    for (const then of this.changed) then();
    this.asked = false;
  }
}

/** Follows a number softly, so a wheel's steps don't show. It arrives, and then it rests. */
export class Follow {
  value: number | undefined;
  private readonly time: number;
  constructor(time: number) { this.time = time; }

  /** There at once. */
  jump(value: number): void { this.value = value; }

  /** One step nearer. Answers whether there is still some way to go. Over `far` it doesn't travel, it's just there. */
  to(want: number, passed: number, far = Infinity): boolean {
    if (this.value === undefined || Math.abs(want - this.value) > far) { this.value = want; return false; }
    this.value += (want - this.value) * (1 - Math.exp(-passed / this.time));
    if (Math.abs(want - this.value) < 0.001) this.value = want;
    return this.value !== want;
  }
}
