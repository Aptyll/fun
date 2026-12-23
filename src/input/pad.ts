/** Which names are printed on the buttons. Browsers report buttons by position, so only the labels differ. */
export type Family = 'xbox' | 'playstation' | 'nintendo';

/** Button positions in the browser's standard layout. */
export const BTN = {
  down: 0, right: 1, left: 2, up: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, l3: 10, r3: 11, padUp: 12, padDown: 13, padLeft: 14, padRight: 15,
} as const;

const REST = 0.2, FULL = 0.94;       // worn sticks rest a little off centre and never quite reach the rim
const PRESS = 0.5, RELEASE = 0.35;   // triggers are analogue: a gap between the two stops flutter

const LEFT = -1, RIGHT = -2;         // sticks, kept beside button numbers
const tilt = (p: Gamepad, s: number) => (s === LEFT ? Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) : Math.hypot(p.axes[2] ?? 0, p.axes[3] ?? 0));

export interface Stick { x: number; y: number; /** 0 to 1 */ push: number }

/** Reads whichever controller was touched last. Call `poll` once a frame, then ask what is down and what was just pressed. */
export class Pad {
  readonly move: Stick = { x: 0, y: 0, push: 0 };
  readonly aim: Stick = { x: 0, y: 0, push: 0 };
  family: Family = 'xbox';
  /** Something was pressed or pushed this frame. */
  active = false;
  current: Gamepad | null = null;
  private index = -1;
  private down = new Set<number>();
  private hit = new Set<number>();
  private ready = new Map<number, Set<number>>(); // per controller: buttons seen up and sticks seen centred, so one held while plugging in, or stuck, does nothing

  poll() {
    this.hit.clear();
    this.active = false;
    const pads = Pad.list();
    for (const i of this.ready.keys()) if (!pads.some((p) => p.index === i)) this.ready.delete(i);
    let pad = pads.find((p) => p.index === this.index);
    // a second controller takes over as soon as it is used
    for (const p of pads) {
      const seen = this.ready.get(p.index) ?? new Set<number>();
      this.ready.set(p.index, seen);
      p.buttons.forEach((b, i) => { if (!lit(b, i, false)) seen.add(i); });
      for (const s of [LEFT, RIGHT]) if (tilt(p, s) < 0.35) seen.add(s);
      const used = p.buttons.some((b, i) => seen.has(i) && lit(b, i, false)) || (seen.has(LEFT) && tilt(p, LEFT) > 0.6);
      if (p !== pad && used && !this.down.size && this.move.push < 0.3) pad = p;
    }
    if (pad?.index !== this.index) this.down.clear();
    this.current = pad ?? null;
    this.index = pad?.index ?? -1;
    if (!pad) { this.down.clear(); set(this.move, 0, 0); set(this.aim, 0, 0); return; }

    const seen = this.ready.get(pad.index)!, standard = pad.mapping === 'standard';
    this.family = familyOf(pad.id);
    pad.buttons.forEach((b, i) => {
      if (!standard && i > BTN.start) return; // an unknown layout: trust the common part only
      const was = this.down.has(i), is = seen.has(i) && lit(b, i, was);
      if (is && !was) { this.down.add(i); this.hit.add(i); } else if (!is && was) this.down.delete(i);
    });
    if (seen.has(LEFT)) set(this.move, pad.axes[0] ?? 0, pad.axes[1] ?? 0); else set(this.move, 0, 0);
    // on an unknown layout these axes may be triggers, which rest at -1 and would aim forever
    if (standard && seen.has(RIGHT)) set(this.aim, pad.axes[2] ?? 0, pad.axes[3] ?? 0); else set(this.aim, 0, 0);
    this.active = this.hit.size > 0 || this.move.push > 0.15 || this.aim.push > 0.15;
  }

  held(b: number) { return this.down.has(b); }
  /** Any button was just pressed. */
  get any() { return this.hit.size > 0; }
  /** The button just pressed, if any. */
  get first(): number | null { return [...this.hit][0] ?? null; }
  pressed(b: number) { return this.hit.has(b); }
  /** The d-pad as -1, 0 or 1 on each axis. */
  cross(): [number, number] {
    const on = (b: number) => (this.held(b) ? 1 : 0);
    return [on(BTN.padRight) - on(BTN.padLeft), on(BTN.padDown) - on(BTN.padUp)];
  }

  private static list(): Gamepad[] {
    // throws where an embedding page does not allow controllers
    try { return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected); } catch { return []; }
  }
}

function lit(b: GamepadButton, i: number, was: boolean) {
  return i === BTN.lt || i === BTN.rt ? Math.max(b.value, b.pressed && b.value === 0 ? 1 : 0) > (was ? RELEASE : PRESS) : b.pressed;
}

/** Dead centre and rim are measured on the stick's distance, not per axis, so slow diagonals stay smooth. */
function set(s: Stick, x: number, y: number) {
  const d = Math.hypot(x, y);
  s.push = d <= REST ? 0 : Math.min(1, (d - REST) / (FULL - REST));
  s.x = s.push ? (x / d) * s.push : 0;
  s.y = s.push ? (y / d) * s.push : 0;
}

/** Chrome and Firefox put maker numbers in the name; Safari only gives the product name. */
export function familyOf(id: string): Family {
  if (/xbox|045e|xinput/i.test(id)) return 'xbox';
  if (/054c|playstation|dual ?sense|dual ?shock|^wireless controller/i.test(id)) return 'playstation';
  if (/057e|nintendo|joy-?con|^pro controller/i.test(id)) return 'nintendo';
  return 'xbox';
}
