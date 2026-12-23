import * as THREE from 'three';
import { keys, type KeyUse } from './bindings';
import type { Fighter } from '../game/combat';
import type { Action, Input, Source } from './input';
import { LeftClick, pointedAt } from './leftclick';

const BUTTONS = [[1, 'Mouse0'], [2, 'Mouse2'], [4, 'Mouse1'], [8, 'Mouse3'], [16, 'Mouse4']] as const; // bits of `buttons`
const WALK: ReadonlySet<KeyUse> = new Set<KeyUse>(['up', 'down', 'left', 'right', 'walkTo', 'stand', 'mute']); // read elsewhere, not actions

const STILL: readonly KeyUse[] = ['stand', 'up', 'down', 'left', 'right'];

/** Keyboard and mouse. What each key and mouse button does is in bindings.ts; attacks and abilities go towards the mouse, and the left button is in leftclick.ts. */
export class Desktop implements Source {
  readonly device = 'desktop';
  private down = new Set<string>(); // keys and mouse buttons
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mouse = new THREE.Vector2();
  private seen = false; // the mouse has been somewhere, so it can aim
  private left: LeftClick;
  private last = 0;

  constructor(private input: Input, private view: HTMLElement, private camera: THREE.Camera, private fighters: ReadonlySet<Fighter>) {
    this.left = new LeftClick(() => this.point(), fighters, (on) => { if (on) input.press('attack', 'desktop', true); else if (!this.holds('attack')) input.release('attack'); });
    input.onDevice((d) => { if (d !== 'desktop') this.left.reset(); }); // another device took over mid-walk
    // while one mouse button is down, another going down or up arrives as a move
    const mouse = (e: PointerEvent) => {
      this.mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      if (e.pointerType === 'mouse') this.seen = true;
      const bits = e.ctrlKey && e.buttons === 1 ? 2 : e.buttons; // Ctrl and a click is the right button on a Mac
      for (const [bit, code] of BUTTONS) {
        if (!(bits & bit)) this.up(code); else if (e.button >= 0 && !this.down.has(code)) this.press(code);
      }
    };
    view.addEventListener('pointerdown', (e) => {
      input.use('desktop');
      if (input.paused) return;
      this.seen = e.pointerType === 'mouse';
      mouse(e);
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove', mouse);
    addEventListener('pointerup', () => { for (const [, code] of BUTTONS) this.up(code); });
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R and the like belong to the browser
      input.use('desktop');
      if (!e.repeat && this.press(e.code)) e.preventDefault();
      else if (e.repeat && this.down.has(e.code) && keys.use(e.code) && !input.paused) e.preventDefault(); // Tab or the arrows must not move the page
    });
    addEventListener('keyup', (e) => {
      if (e.key === 'Meta') input.reset(); // a Mac never reports letters let go while Cmd was down
      this.up(e.code);
    });
  }

  /** Returns true when the game used it. Menus keep the keys for their own buttons, apart from the ones that open and close the inventory, the map and the ability forms. */
  private press(code: string) {
    const { input } = this, use = keys.use(code);
    if (!use || (input.paused && ((use !== 'inventory' && use !== 'map' && use !== 'forms') || code === 'Tab'))) return false;
    this.down.add(code);
    if (use === 'walkTo') this.left.press(this.still());
    if (!WALK.has(use)) input.press(use as Action, 'desktop');
    return true;
  }

  private up(code: string) {
    if (!this.down.delete(code)) return;
    const use = keys.use(code);
    if (use === 'walkTo') this.left.release();
    if (use && !WALK.has(use) && !this.holds(use)) this.input.release(use as Action);
  }

  private holds(use: KeyUse) { return keys.of(use).some((c) => this.down.has(c)); }

  private point() { this.ray.setFromCamera(this.mouse, this.camera); return this.ray.ray; }
  /** The left button attacks from where he is: Shift is down, or the keys do the walking. */
  private still() { return STILL.some((use) => this.holds(use)); }

  spot(out: THREE.Vector3, a?: Action) {
    const prey = a === 'attack' && this.left.target;
    if (prey) { out.copy(prey.pos); return true; }
    if (!this.seen) return false;
    return this.point().intersectPlane(this.ground, out) !== null;
  }

  steer(out: THREE.Vector3, hero: THREE.Vector3) {
    const k = (use: KeyUse) => +this.holds(use), now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const cursor = this.seen && (this.left.target || pointedAt(this.point(), this.fighters)) ? 'crosshair' : '';
    if (this.view.style.cursor !== cursor) this.view.style.cursor = cursor;
    const walks = this.left.steer(out, hero, this.still(), dt), x = k('right') - k('left'), z = k('down') - k('up');
    if (this.holds('stand')) return false;
    if (!x && !z) return walks;
    out.set(x, 0, z).normalize();
    return true;
  }

  reset() { this.down.clear(); this.left.reset(); }
}
