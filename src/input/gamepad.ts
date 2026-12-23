import type * as THREE from 'three';
import { settings } from '../game/settings';
import { answer, buttons } from './bindings';
import type { Action, Device, Input, Source } from './input';
import { showButtons } from './hints';
import { Pad } from './pad';
import { PadMenu } from './padmenu';
import { Rumble } from './rumble';

const PLAY = ['attack', 'dodge', 'skill1', 'skill2', 'skill3', 'interact'] as const satisfies readonly Action[];
const MENU = ['pause', 'inventory', 'map', 'forms'] as const satisfies readonly Action[];
const HINT = 12000; // ms the start line shows again when a controller is picked up

/** Plays the game with a controller: a source for the shared input, plus menus, vibration and button hints. */
export class GamepadSource implements Source {
  readonly device: Device = 'gamepad';
  readonly pad = new Pad();
  readonly rumble = new Rumble(this.pad, () => this.input.device === 'gamepad');
  /** Runs on every button press, so sound can start: browsers keep it off until the player does something. */
  onPress?: () => void;
  private menu = new PadMenu();
  private holding = new Set<Action>();
  private nudge = 0; // how far the mouse moved since the controller was last touched

  constructor(private input: Input) {
    let told = false;
    input.onDevice((d) => {
      document.documentElement.dataset.device = d; // index.html hides the cursor and picks the hint line by it
      showButtons(d === 'gamepad' ? this.pad.family : null);
      if (d !== 'gamepad') { this.menu.leave(); return; }
      this.nudge = 0;
      const hint = document.querySelector<HTMLElement>('#hint');
      if (told || !hint) return;
      told = true;
      hint.style.opacity = '';
      setTimeout(() => { hint.style.opacity = '0'; }, HINT);
    });
    addEventListener('pointermove', (e) => {
      if (input.device !== 'gamepad' || e.pointerType !== 'mouse') return;
      this.nudge += Math.hypot(e.movementX, e.movementY);
      if (this.nudge > 12) input.use('desktop');
    });
    // batteries run out mid-fight
    addEventListener('gamepaddisconnected', (e) => {
      if (input.device !== 'gamepad' || e.gamepad.index !== this.pad.current?.index || input.paused || PadMenu.open()) return;
      input.press('pause', 'gamepad');
      input.release('pause');
    });
  }

  /** Runs once per drawn frame, also while a menu is open. */
  poll() {
    const { pad, input } = this;
    pad.poll();
    if (pad.active) { this.nudge = 0; input.use('gamepad'); showButtons(pad.family); }
    if (pad.any) this.onPress?.();
    if (input.device !== 'gamepad') { this.letGo(); return; }
    if (answer(pad.first)) { this.letGo(); return; } // the controls screen waits for a button
    const menu = this.menu.update(pad, performance.now()), title = PadMenu.open();
    // the title has nothing to go back to, and there Start means begin
    if (title?.dataset.screen === 'title' && buttons.of('pause').some((b) => pad.pressed(b))) title.querySelector<HTMLElement>('[autofocus]')?.click();
    else for (const a of MENU) this.report(a);
    if (menu || input.paused) this.letGo(); else for (const a of PLAY) this.report(a);
  }

  /** Only a fresh press starts an action, so the press that closed a menu does nothing in the game. */
  private report(a: Action) {
    const on = buttons.of(a);
    if (on.some((b) => this.pad.pressed(b))) { this.holding.add(a); this.input.press(a, 'gamepad'); }
    else if (this.holding.has(a) && !on.some((b) => this.pad.held(b))) { this.holding.delete(a); this.input.release(a); }
  }

  steer(out: THREE.Vector3) {
    const move = settings.swapSticks ? this.pad.aim : this.pad.move, [x, y] = this.pad.cross();
    if (x || y) { out.set(x, 0, y).normalize(); return true; }
    out.set(move.x, 0, move.y); // screen up is north
    return move.push > 0;
  }

  aim(out: THREE.Vector3) {
    const aim = settings.swapSticks ? this.pad.move : this.pad.aim;
    if (aim.push < 0.25) return false; // the angle is unsteady near the centre
    out.set(aim.x, 0, aim.y).normalize();
    return true;
  }

  reset() { this.letGo(); }

  private letGo() {
    for (const a of this.holding) this.input.release(a);
    this.holding.clear();
  }
}
