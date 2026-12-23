import type * as THREE from 'three';
import type { Action, Device, Input, Source } from './input';
import { LAYOUT, showButtons } from './hints';
import { Pad } from './pad';
import { PadMenu } from './padmenu';
import { Rumble } from './rumble';

const ACTIONS = ['attack', 'dodge', 'skill1', 'skill2', 'skill3'] as const satisfies readonly Action[];

/** What the controller can ask of the rest of the game. Each is optional until that part exists. */
export interface PadLinks { pause?: () => void; inventory?: () => void; /** The first press, for starting sound. */ wake?: () => void }

/** Plays the game with a controller: a source for the shared input, plus menus, vibration and button hints. */
export class GamepadSource implements Source {
  readonly device: Device = 'gamepad';
  readonly pad = new Pad();
  readonly rumble = new Rumble(this.pad, () => this.input.device === 'gamepad');
  private menu = new PadMenu();
  private holding = new Set<Action>();

  constructor(private input: Input, private links: PadLinks = {}) {
    input.onDevice((d) => {
      showButtons(d === 'gamepad' ? this.pad.family : null);
      document.documentElement.style.cursor = d === 'gamepad' ? 'none' : '';
      if (d !== 'gamepad') this.menu.leave();
    });
    // batteries run out mid-fight
    addEventListener('gamepaddisconnected', (e) => { if (input.device === 'gamepad' && e.gamepad.index === this.pad.current?.index && !PadMenu.open()) this.links.pause?.(); });
  }

  /** Call once per drawn frame, also while the game is paused. */
  poll(now: number) {
    const { pad, input } = this;
    pad.poll();
    if (pad.active) { input.use('gamepad'); showButtons(pad.family); this.links.wake?.(); }
    if (input.device !== 'gamepad') { this.reset(); return; }
    const menu = this.menu.update(pad, now), hit = (b: readonly number[]) => b.some((i) => pad.pressed(i));
    if (menu) this.reset();
    if (hit(LAYOUT.pause)) { this.links.pause?.(); return; }
    if (hit(LAYOUT.inventory)) { this.links.inventory?.(); return; }
    if (menu || input.paused) return;
    for (const a of ACTIONS) {
      const held = LAYOUT[a].some((i) => pad.held(i));
      // only a fresh press starts an action, so the press that closed a menu does nothing here
      if (hit(LAYOUT[a])) { this.holding.add(a); input.press(a, 'gamepad'); }
      else if (!held && this.holding.delete(a)) input.release(a);
    }
  }

  steer(out: THREE.Vector3) {
    const { move } = this.pad, [x, y] = this.pad.cross();
    if (x || y) { out.set(x, 0, y).normalize(); return true; }
    out.set(move.x, 0, move.y); // screen up is north
    return move.push > 0;
  }

  aim(out: THREE.Vector3) {
    const { aim } = this.pad;
    if (aim.push < 0.25) return false; // the angle is unsteady near the centre
    out.set(aim.x, 0, aim.y).normalize();
    return true;
  }

  reset() {
    for (const a of this.holding) this.input.release(a);
    this.holding.clear();
  }
}
