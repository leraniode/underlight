/** Answers whether it needs the next frame too. `now` is in ms, and `passed` is how long ago the last frame was. */
export type Job = (now: number, passed: number) => boolean;

/** How long a frame may take before the film is drawn smaller, in ms, and how small it may get. */
const SLOW = 36, SMALLEST = 0.5;

/** One clock runs the page. It wakes when something changes, and stops when nobody needs another frame. */
export class Clock {
  /** Less on a machine that can't keep up: the film gets smaller, not slower. */
  detail = 1;
  private readonly jobs = new Set<Job>();
  private asked = false;
  private last = 0;
  private usual = 16;
  private readonly smaller = new Set<() => void>();

  add(job: Job): void { this.jobs.add(job); }
  /** Called when the film has to be drawn at another detail. */
  onsmaller(then: () => void): void { this.smaller.add(then); }

  wake(): void {
    if (this.asked) return;
    this.asked = true;
    requestAnimationFrame(now => this.tick(now));
  }

  private tick(now: number): void {
    this.asked = false;
    const gap = this.last ? now - this.last : 0, passed = gap ? Math.min(60, gap) : 16;
    // a very long gap is a page that was hidden, not a slow one
    if (gap && gap < 400) this.usual = this.usual * 0.9 + gap * 0.1;
    if (this.usual > SLOW && this.detail > SMALLEST) {
      this.detail = Math.max(SMALLEST, this.detail * 0.8);
      this.usual = 16;
      for (const then of this.smaller) then();
    }
    let more = false;
    for (const job of this.jobs) if (job(now, passed)) more = true;
    this.last = more ? now : 0;
    if (more) this.wake();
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
