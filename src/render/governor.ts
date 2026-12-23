/** How much is drawn. `pixels` caps the size of the picture, which costs far more than anything else on most machines. */
export interface Level {
  name: 'low' | 'medium' | 'high';
  pixels: number;
  /** Edge smoothing samples, sun shadow size, and the share of grass kept. */
  samples: 2 | 4; shadow: 2048 | 4096; grass: number;
  /** Grass blades with one bend less. */
  plain: boolean;
}
const high = { name: 'high', samples: 4, shadow: 4096, grass: 1, plain: false } as const;
const medium = { name: 'medium', samples: 4, shadow: 2048, grass: 0.75, plain: true } as const;
const low = { name: 'low', samples: 2, shadow: 2048, grass: 0.5, plain: true } as const;

/** What each choice in the settings gives. */
export const CHOICES = { high: { ...high, pixels: 8.3e6 }, medium: { ...medium, pixels: 2.1e6 }, low: { ...low, pixels: 1.0e6 } } satisfies Record<string, Level>;

/** What `auto` walks through, richest first. Sharpness gives way first, because the look survives that best. */
export const LADDER: readonly Level[] = [
  { ...high, pixels: 8.3e6 }, { ...high, pixels: 5.2e6 }, { ...high, pixels: 3.7e6 }, { ...high, pixels: 2.6e6 }, { ...high, pixels: 1.9e6 },
  { ...medium, pixels: 1.5e6 }, { ...medium, pixels: 1.15e6 }, { ...low, pixels: 0.85e6 },
];
/** Rich from the first frame: a machine that cannot hold it steps down within seconds, while one that starts blurry may never find out it could do better. */
export const START = 1;
/** Where to begin after settling on `rung` last time: one better, so a bad moment is forgotten over the next visits instead of kept for good. */
export const startAfter = (rung: number) => (rung <= START ? rung : rung - 1);

/** Slower than this many milliseconds a frame counts as struggling: 50 a second. */
const SLOW = 20;
/** A step has to win at least this share of the frame time, or the pixels were not the problem. */
const WORTH = 0.07;
/** Seconds without a slow frame before trying a better picture on a screen that cannot show how much room there is, and before a rung that failed gets another chance. */
const CALM = 20, AGAIN = 120;

const middle = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1];

/**
 * Finds the richest rung a machine can hold. It steps down after about two seconds of slow frames and checks that the step helped: a browser that
 * holds every page to 30 frames a second, or a busy processor, gains nothing from a blurrier picture, so then it goes back and stays.
 * It climbs when there is proof of room to spare, or after a long smooth stretch. A rung that proved too slow is left alone for two minutes, then twice as long each time.
 */
export class Governor {
  rung: number;
  private native: () => number;
  private change: (rung: number) => void;
  private frames: number[] = [];
  private busy: number[] = [];
  private time = 0;
  private long = 0;
  private slow = 0; private fast = 0;
  /** Frames to ignore after a change, while the graphics card settles. */
  private rest = 30;
  private trial: { from: number; was: number } | null = null;
  private ceiling = 0;
  private clock = 0; private smooth = 0; private again = 0; private patience = AGAIN;
  /** Set while textures are still arriving: hitches then say nothing about the machine, so only real trouble counts. */
  settling = false;
  /** Lowering stopped helping: wait until things get clearly worse than this before trying again. */
  gaveUp = 0;

  /** `native` is how many pixels the window has, so rungs that would look the same are skipped. */
  constructor(rung: number, native: () => number, change: (rung: number) => void) { this.rung = rung; this.native = native; this.change = change; }

  get level(): Level { return LADDER[this.rung]; }

  /** Call for every drawn frame with its length, and the graphics card's own time when the browser tells. */
  frame(ms: number, gpu: number | null) {
    // one very long frame is a hidden tab or a hitch, several in a row are a machine in trouble
    this.long = ms > 400 ? this.long + 1 : 0;
    if (this.long === 1) return this.pause();
    if (this.rest > 0) { this.rest -= Math.max(1, ms / 16); return; }
    this.frames.push(ms);
    if (gpu !== null) this.busy.push(gpu);
    this.time += ms;
    this.clock += ms / 1000;
    if (this.time < 800 || this.frames.length < (this.time > 2500 ? 3 : 12)) return;
    const typical = middle(this.frames), work = this.busy.length > 5 ? middle(this.busy) : null;
    this.frames.length = this.busy.length = this.time = 0;
    this.judge(typical, work);
  }

  /** Forget the frames so far, after anything that is not ordinary play. */
  pause() { this.frames.length = this.busy.length = this.time = 0; this.rest = 20; }

  /** The next rung in a direction that would actually change the picture here. */
  private next(dir: 1 | -1): number | null {
    const now = this.level, size = (l: Level) => Math.min(l.pixels, this.native());
    for (let i = this.rung + dir; i >= 0 && i < LADDER.length; i += dir) if (LADDER[i].name !== now.name || size(LADDER[i]) !== size(now)) return i;
    return null;
  }

  private go(rung: number) { this.rung = rung; this.slow = this.fast = this.smooth = 0; this.pause(); this.change(rung); }

  private judge(ms: number, gpu: number | null) {
    if (this.trial) {
      const t = this.trial;
      if (ms > t.was * (1 - WORTH) && ms > SLOW) {
        // screens show a late frame a whole beat later, so a real gain can stay hidden for several steps: look all the way down before giving up
        const more = this.next(1);
        if (more !== null) return this.go(more);
        this.trial = null;
        this.gaveUp = t.was;
        return this.go(t.from);
      }
      this.trial = null;
    }
    if (ms <= SLOW) this.gaveUp = 0;
    const idle = gpu !== null && gpu < 12; // the card is waiting for something else, so easing its work would not help
    if (ms > SLOW && ms > this.gaveUp * 1.3 && !idle) {
      this.fast = this.smooth = 0;
      if (this.settling && ms < 45) return;
      if (++this.slow < (ms > 45 ? 1 : 2)) return;
      const down = this.next(1);
      if (down === null) return;
      this.trial = { from: this.rung, was: ms };
      this.ceiling = Math.max(this.ceiling, this.rung + 1);
      this.again = this.clock + this.patience;
      this.patience *= 2;
      return this.go(down);
    }
    this.slow = 0;
    if (this.ceiling && this.clock > this.again) this.ceiling--;
    const up = this.next(-1);
    if (up === null || up < this.ceiling) return;
    // room to spare: the card says so, or a fast screen shows it
    const grow = Math.min(LADDER[up].pixels, this.native()) / Math.min(this.level.pixels, this.native());
    const room = gpu !== null ? gpu * grow * 1.15 < 11 : ms * grow * 1.15 < 13;
    this.fast = room ? this.fast + 1 : 0;
    // a 60 Hz screen shows 16.7 ms whether the card is half asleep or nearly full, so without its own clock the only way to know is to try
    this.smooth = gpu === null && ms < 17.5 ? this.smooth + 0.8 : 0;
    if (this.fast >= 5 || (this.smooth > CALM && !this.settling)) this.go(up);
  }
}
