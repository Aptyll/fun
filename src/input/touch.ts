import type { Vector3 } from 'three';
import type { Action, Input, Source } from './input';

// Two thumbs: the left one steers wherever it lands, the right one has a big attack button with everything else fanned around it.
const REACH = 52;       // CSS pixels from the middle of the stick to full speed
const DEAD = 0.16;      // share of REACH that does nothing, so a resting thumb stands still
const REPEAT = 260;     // milliseconds a finger rests on attack before it keeps swinging
const YIELD = 700;      // milliseconds that swinging holds off after another button, so a dodge asked for mid-swing is not replaced
const FAN = 104;        // CSS pixels from the middle of the attack button to the ones around it

const line = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

interface Button { name: string; icon: string; /** Degrees around the attack button, 0 to its right and 90 above it. */ at?: number }
/** Only actions the game has bound are shown, so an empty slot takes no space. */
const PLAY: Partial<Record<Action, Button>> = {
  attack: { name: 'Attack', icon: line('M20 4l-1 5L9.5 18.5l-4-4L15 5zM4 13l7 7M7.2 16.8L4 20') },
  dodge: { name: 'Dodge', at: 184, icon: line('M12 6l-6 6 6 6M19 6l-6 6 6 6') },
  skill1: { name: 'Skill 1', at: 147, icon: line('M19.5 9A8 8 0 1 0 20 13.5M20 4v5h-5M15.5 12a3.5 3.5 0 1 1-2-3.2') },
  skill2: { name: 'Skill 2', at: 110, icon: line('M12 3v11M8 10.5l4 4 4-4M3.5 16.5L6.5 20M20.5 16.5L17.5 20M12 18.5V21') },
  skill3: { name: 'Skill 3', at: 73, icon: line('M6 20c-1-6 2-13 12-16M11 20.5c-.5-4 1.5-8.5 8-11M16 20.5c0-2 .8-4 3.5-5.5') },
};
const MENUS: Partial<Record<Action, Button>> = {
  inventory: { name: 'Gear', icon: line('M8 8V7a4 4 0 0 1 8 0v1M6 8h12l1.5 12h-15zM9.5 13h5') },
  pause: { name: 'Pause', icon: line('M9 6v12M15 6v12') },
};

const CSS = `
html:not([data-device=touch]) #touch { display: none; }
[data-device=touch] #hint { display: none; }
/* thumbs cover the bottom of the screen, so health moves to the top */
[data-device=touch] #health { bottom: auto; top: calc(12px + env(safe-area-inset-top)); }
#touch { position: fixed; inset: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); --size: 1;
  pointer-events: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
@media (min-width: 700px) and (min-height: 700px) { #touch { --size: 1.25; } }
#touch button { position: absolute; padding: 0; border: 0; border-radius: 50%; color: #f6e2c4; background: #1a1119a6; box-shadow: inset 0 0 0 1.5px #c99a5ab3, 0 2px 8px #0006;
  pointer-events: auto; touch-action: none; -webkit-tap-highlight-color: transparent; transition: background .15s, scale .15s; }
#touch button::before { content: ''; position: absolute; inset: -7px; border-radius: 50%; } /* forgives a thumb that lands just beside it */
#touch button[hidden] { display: none; }
#touch button svg { position: relative; display: block; width: 50%; margin: auto; }
#touch button.on { background: #7a3a22cc; scale: .94; }
#touch .play { width: calc(56px * var(--size)); height: calc(56px * var(--size)); translate: 50% 50%;
  right: calc((66px + var(--x) * 1px) * var(--size)); bottom: calc((66px + var(--y) * 1px) * var(--size)); }
#touch .attack { width: calc(88px * var(--size)); height: calc(88px * var(--size)); }
#touch .wait { color: #f6e2c473; }
#touch .play::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(#0000 calc(var(--ready, 1) * 360deg), #0a0609b3 0); }
#touch .menus { position: absolute; right: 12px; top: 10px; display: flex; gap: 14px; }
#touch .menus button { position: relative; width: 40px; height: 40px; }
#touch .stick { position: absolute; left: 0; top: 0; width: ${REACH * 2}px; height: ${REACH * 2}px; margin: -${REACH}px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px #c99a5a80; background: #1a111940;
  opacity: 0; transition: opacity .2s; }
#touch .stick.on { opacity: 1; }
#touch .stick i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px; border-radius: 50%; background: #f6e2c4b3; box-shadow: 0 2px 6px #0006; }
/* before the first touch the stick rests where a thumb would, to show that it exists */
#touch.new .stick { opacity: .6; left: 92px; top: calc(100% - 92px); transform: none !important; }
#touch p { position: absolute; left: 0; right: 0; top: 24%; margin: 0; text-align: center; color: #f3dfc6; font: 500 17px/1.4 Alegreya, Georgia, serif; text-shadow: 0 1px 4px #000a; opacity: 0; transition: opacity 1s; }
@media (orientation: portrait) and (max-width: 600px) { #touch.new p { opacity: .85; } }
#touch.menu { display: none; } /* screens bring their own way out */
`;

/** Thumb controls for phones and tablets. Nothing shows until a finger is the device in use. */
export class Touch implements Source {
  readonly device = 'touch';
  private root = document.createElement('div');
  private stick = document.createElement('div');
  private knob = document.createElement('i');
  private finger = -1;                  // pointer that holds the stick
  private base = { x: 0, y: 0 };
  private dir = { x: 0, y: 0 };         // -1 to 1 on screen
  private buttons = new Map<Action, { el: HTMLButtonElement; finger: number; since: number; ready: number }>();

  /** `ready` says how far an action has recovered, from 0 to 1. */
  constructor(private input: Input, view: HTMLElement, private ready: (a: Action) => number = () => 1) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.root.id = 'touch';
    this.root.className = 'new';
    this.stick.className = 'stick';
    this.stick.append(this.knob);
    const turn = document.createElement('p'), menus = document.createElement('div');
    turn.textContent = 'Turn sideways for a wider view';
    menus.className = 'menus';
    this.root.append(turn, this.stick, menus);
    for (const [a, b] of Object.entries(PLAY) as [Action, Button][]) this.root.append(this.button(a, b, 'play'));
    for (const [a, b] of Object.entries(MENUS) as [Action, Button][]) menus.append(this.button(a, b, 'menu'));
    document.querySelector('#veil')!.before(this.root);

    const show = () => { document.documentElement.dataset.device = input.device; };
    input.onDevice(show);
    show();
    // the first touch counts, also on a laptop that was using its mouse a moment ago
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') input.use('touch'); }, true);
    addEventListener('contextmenu', (e) => { if (input.device === 'touch') e.preventDefault(); });

    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || input.paused || this.finger >= 0 || e.clientX > innerWidth * 0.55) return;
      this.finger = e.pointerId;
      view.setPointerCapture(e.pointerId);
      this.base = { x: e.clientX, y: e.clientY };
      this.root.classList.remove('new');
      this.stick.classList.add('on');
      this.drag(e.clientX, e.clientY);
    });
    view.addEventListener('pointermove', (e) => { if (e.pointerId === this.finger) this.drag(e.clientX, e.clientY); });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) view.addEventListener(end, (e) => { if (e.pointerId === this.finger) this.drop(); });
  }

  private button(a: Action, b: Button, kind: string) {
    const el = document.createElement('button'), s = { el, finger: -1, since: 0, ready: 1 };
    el.type = 'button';
    el.className = `${kind} ${a}`;
    el.hidden = true;
    el.tabIndex = -1; // a keyboard has its own keys for these
    el.setAttribute('aria-label', b.name);
    el.innerHTML = b.icon;
    const r = b.at === undefined ? 0 : FAN, turn = ((b.at ?? 0) * Math.PI) / 180;
    el.style.setProperty('--x', (-Math.cos(turn) * r).toFixed(1));
    el.style.setProperty('--y', (Math.sin(turn) * r).toFixed(1));
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (s.finger >= 0) return;
      s.finger = e.pointerId;
      s.since = performance.now();
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      if (a !== 'attack') this.buttons.get('attack')!.since = s.since + YIELD - REPEAT;
      this.input.press(a, 'touch');
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(end, (e) => {
      if (e.pointerId !== s.finger) return;
      s.finger = -1;
      el.classList.remove('on');
      this.input.release(a);
    });
    this.buttons.set(a, s);
    return el;
  }

  private drag(x: number, y: number) {
    let dx = x - this.base.x, dy = y - this.base.y;
    const far = Math.hypot(dx, dy);
    if (far > REACH) { // the stick follows a thumb that wanders off, so turning back answers at once
      this.base.x += dx * (1 - REACH / far); this.base.y += dy * (1 - REACH / far);
      dx *= REACH / far; dy *= REACH / far;
    }
    this.dir = { x: dx / REACH, y: dy / REACH };
    const box = this.root.getBoundingClientRect(); // starts inside the notch
    this.stick.style.transform = `translate(${this.base.x - box.left}px, ${this.base.y - box.top}px)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  private drop() {
    this.finger = -1;
    this.dir = { x: 0, y: 0 };
    this.stick.classList.remove('on');
  }

  poll() {
    const { input } = this;
    if (input.device !== 'touch') return;
    this.root.classList.toggle('menu', input.paused);
    for (const [a, s] of this.buttons) {
      if (s.el.hidden === input.has(a)) s.el.hidden = !input.has(a);
      if (s.el.hidden) continue;
      const ready = Math.round(Math.min(1, this.ready(a)) * 60) / 60;
      if (ready !== s.ready) {
        s.ready = ready;
        s.el.style.setProperty('--ready', `${ready}`);
        s.el.classList.toggle('wait', ready < 1);
      }
    }
    const hit = this.buttons.get('attack')!; // tapping on glass is tiring, so holding attack keeps swinging
    if (hit.finger >= 0 && performance.now() - hit.since > REPEAT) input.press('attack', 'touch');
  }

  steer(out: Vector3) {
    if (this.finger < 0) return false;
    const { x, y } = this.dir, far = Math.hypot(x, y), go = Math.min(1, Math.max(0, (far - DEAD) / (0.85 - DEAD)));
    out.set(go ? (x / far) * go : 0, 0, go ? (y / far) * go : 0);
    return true;
  }

  reset() {
    this.drop();
    for (const s of this.buttons.values()) { s.finger = -1; s.el.classList.remove('on'); }
  }
}
