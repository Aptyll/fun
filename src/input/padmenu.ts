import { back } from '../ui/screens';
import { BTN, type Pad } from './pad';

// Moves through any open screen with a controller. A screen is an element with data-screen; its controls are ordinary buttons,
// sliders, selects and tabindex=0 elements. `autofocus` marks where to start, `data-back` the control that B presses,
// A screen that knows its own rows can answer `padstep` with preventDefault and move the focus itself.

const CONTROLS = 'button, a[href], input:not([type=hidden]), select, summary, [tabindex="0"]';
const FIRST = 380, AGAIN = 115; // ms before a held direction repeats, and between repeats
const CSS = '[data-pad-focus]:not(:focus-visible) { outline: 2px solid #ffcf7a; outline-offset: 3px; }'; // for when the browser thinks a mouse is in use

type Way = [number, number];
const shown = (e: HTMLElement) => e.checkVisibility({ visibilityProperty: true, opacityProperty: false }) && e.getClientRects().length > 0;
const middle = (r: DOMRect): Way => [r.x + r.width / 2, r.y + r.height / 2];

export class PadMenu {
  private screen: HTMLElement | null = null;
  private at: HTMLElement | null = null;
  private spot: DOMRect | null = null; // where the selection was, in case its element goes away
  private way: Way = [0, 0];
  private wait = 0; // ms until a held direction repeats
  private last = 0;

  constructor() {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.append(s);
  }

  /** The screen on top, if any is open. */
  static open(): HTMLElement | null {
    return [...document.querySelectorAll<HTMLElement>('[data-screen]')].filter((e) => !e.closest('[inert]') && shown(e)).pop() ?? null;
  }

  /** Call once a frame while the controller is in use. Returns true while a screen is open and takes the buttons. */
  update(pad: Pad, now: number): boolean {
    const screen = PadMenu.open();
    this.wait -= Math.min(50, now - this.last); // a slow frame must not turn one press into two
    this.last = now;
    if (screen !== this.screen) {
      this.leave();
      this.screen = screen;
      this.spot = null;
      this.wait = FIRST; // a stick still pushed from walking should not jump down the list at once
    }
    if (!screen) { this.way = this.lean(pad); return false; }

    const all = this.controls(screen), focused = document.activeElement as HTMLElement | null;
    if (focused && focused !== this.at && all.includes(focused)) this.select(focused);
    if (!this.at || !all.includes(this.at)) this.select(this.spot ? this.near(all, this.spot) : all.find((e) => e.autofocus) ?? all[0]);
    else if (document.activeElement !== this.at) this.select(this.at);
    if (this.at) this.spot = this.at.getBoundingClientRect();

    const way = this.lean(pad), fresh = way[0] !== this.way[0] || way[1] !== this.way[1];
    if (way[0] || way[1]) {
      if (fresh || this.wait <= 0) { this.wait = fresh ? FIRST : AGAIN; this.go(all, way, fresh); }
    }
    this.way = way;
    if (pad.aim.push > 0.2) this.scroll(pad.aim.y * 14);

    // Nintendo prints A on the right and B at the bottom, and players expect those meanings
    const swap = pad.family === 'nintendo', yes = swap ? BTN.right : BTN.down, no = swap ? BTN.down : BTN.right;
    if (pad.pressed(yes)) this.at?.click();
    else if (pad.pressed(BTN.left)) this.at?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    else if (pad.pressed(no)) {
      const button = [...screen.querySelectorAll<HTMLElement>('[data-back]')].find(shown);
      if (button) button.click(); else back();
    }
    return true;
  }

  /** Forgets the selection mark, for when mouse or keyboard take over. */
  leave() {
    this.at?.removeAttribute('data-pad-focus');
    this.at = null;
  }

  private controls(root: HTMLElement) {
    return [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter((e) => !e.matches(':disabled, [aria-disabled=true], [tabindex="-1"]') && !e.closest('[inert]') && shown(e));
  }

  /** Stick or d-pad as one of four directions. */
  private lean(pad: Pad): Way {
    const [cx, cy] = pad.cross();
    const x = cx || pad.move.x, y = cy || pad.move.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.5) return [0, 0];
    return Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
  }

  private select(e: HTMLElement | undefined) {
    this.at?.removeAttribute('data-pad-focus');
    this.at = e ?? null;
    if (!e) return;
    e.setAttribute('data-pad-focus', '');
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private go(all: HTMLElement[], [x, y]: Way, fresh: boolean) {
    const e = this.at;
    if (!e) return;
    if (x && this.adjust(e, x)) return;
    if (!e.dispatchEvent(new CustomEvent('padstep', { detail: [x, y], bubbles: true, cancelable: true }))) { // the screen moved by itself
      if (document.activeElement !== e) this.select(document.activeElement as HTMLElement);
      return;
    }
    const from = e.getBoundingClientRect(), [fx, fy] = middle(from);
    let best: HTMLElement | undefined, cost = Infinity, round: HTMLElement | undefined, far = Infinity;
    for (const o of all) {
      if (o === e) continue;
      const r = o.getBoundingClientRect(), [ox, oy] = middle(r);
      const ahead = (ox - fx) * x + (oy - fy) * y;
      // sideways distance counts only where the two do not overlap, so a wide button is "below" everything above it
      const aside = x ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
      const drift = Math.abs(x ? oy - fy : ox - fx);
      // straight ahead beats diagonal, even past a gap in the row. Sideways pushes stay near their row; up and down reach further, so every corner can be got to
      if (ahead > 2) { const c = ahead + (aside ? aside * 4 + drift * 2 + 150 : drift * 0.3); if (c < cost && !(aside > ahead * (x ? 0.7 : 4))) { cost = c; best = o; } }
      else if (!aside && ahead < -2 && ahead + drift * 0.3 < far) { far = ahead + drift * 0.3; round = o; }
    }
    best ??= fresh ? round : undefined; // at the end of a row or list a new push wraps round, a held one stops
    if (best) this.select(best);
  }

  /** Left and right change a slider or list instead of leaving it. */
  private adjust(e: HTMLElement, by: number) {
    if (e instanceof HTMLInputElement && e.type === 'range') {
      const min = +(e.min || 0), max = +(e.max || 100), step = e.step === 'any' ? 0 : +(e.step || 1), jump = Math.max(step, (max - min) / 20);
      e.value = `${Math.min(max, Math.max(min, +e.value + by * jump))}`;
    } else if (e instanceof HTMLSelectElement) {
      let i = e.selectedIndex + by;
      while (e.options[i]?.disabled) i += by;
      if (!e.options[i]) return true;
      e.selectedIndex = i;
    } else return false;
    for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true }));
    return true;
  }

  private near(all: HTMLElement[], spot: DOMRect) {
    const [x, y] = middle(spot), d = (e: HTMLElement) => { const [a, b] = middle(e.getBoundingClientRect()); return Math.hypot(a - x, b - y); };
    return all.reduce<HTMLElement | undefined>((best, e) => (!best || d(e) < d(best) ? e : best), undefined);
  }

  private scroll(by: number) {
    for (let e: HTMLElement | null = this.at ?? this.screen; e; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += by; return; }
      if (e === this.screen) return;
    }
  }
}
