import * as THREE from 'three';
import type { Action, Input, Source } from './input';

const KEYS: Record<string, Action> = { Digit1: 'attack', Space: 'dodge', KeyQ: 'skill1', KeyE: 'skill2', KeyR: 'skill3', KeyT: 'interact', KeyI: 'inventory' };

/** Keyboard and mouse: WASD or arrows, click or hold to walk there, right button or 1 to attack toward the mouse. */
export class Desktop implements Source {
  readonly device = 'desktop';
  private keys = new Set<string>();
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mouse = new THREE.Vector2();
  private held = false; private swinging = false;
  private seen = false; // the mouse has been somewhere, so it can aim
  private goal: THREE.Vector3 | null = null;

  constructor(private input: Input, view: HTMLElement, private camera: THREE.Camera) {
    const point = (e: PointerEvent) => this.mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    view.addEventListener('pointerdown', (e) => {
      input.use('desktop');
      if (input.paused) return;
      point(e); this.seen = e.pointerType === 'mouse';
      // Ctrl and a click is the right button on a Mac
      if (e.button === 2 || e.ctrlKey) { this.swinging = true; input.press('attack', 'desktop'); } else { this.held = true; this.pick(); }
      view.setPointerCapture(e.pointerId);
    });
    // while one mouse button is down, another going down or up arrives as a move
    view.addEventListener('pointermove', (e) => {
      point(e);
      if (e.pointerType !== 'mouse') return;
      this.seen = true;
      if (input.paused) return;
      const right = (e.buttons & 2) !== 0, left = (e.buttons & 1) !== 0;
      if (right && !this.swinging) { this.swinging = true; input.press('attack', 'desktop'); }
      if (!right) this.sheathe();
      if (this.held && !left) this.held = false; else if (left && !this.held && e.button === 0) { this.held = true; this.pick(); }
    });
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointerup', () => { this.held = false; this.sheathe(); });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R and the like belong to the browser
      input.use('desktop');
      this.keys.add(e.code);
      const a = KEYS[e.code];
      if (!a || e.repeat || (input.paused && a !== 'inventory')) return; // menus keep Space and the rest for their own buttons
      e.preventDefault();
      input.press(a, 'desktop');
    });
    addEventListener('keyup', (e) => {
      if (e.key === 'Meta') input.reset(); // a Mac never reports letters let go while Cmd was down
      this.keys.delete(e.code);
      if (KEYS[e.code]) input.release(KEYS[e.code]);
    });
  }

  private sheathe() { if (this.swinging) { this.swinging = false; this.input.release('attack'); } }

  spot(out: THREE.Vector3) {
    if (!this.seen) return false;
    this.ray.setFromCamera(this.mouse, this.camera);
    return this.ray.ray.intersectPlane(this.ground, out) !== null;
  }

  private pick() { this.ray.setFromCamera(this.mouse, this.camera); this.goal = this.ray.ray.intersectPlane(this.ground, new THREE.Vector3()); }

  steer(out: THREE.Vector3, hero: THREE.Vector3) {
    const k = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    out.set(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), 0, k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'));
    if (out.lengthSq() > 0) { this.goal = null; out.normalize(); return true; }
    if (this.input.device !== 'desktop') this.goal = null; // another device took over mid-walk
    if (this.held) this.pick();
    if (!this.goal) return false;
    out.set(this.goal.x - hero.x, 0, this.goal.z - hero.z);
    const d = out.length();
    if (d < 0.25) { this.goal = null; return false; }
    out.multiplyScalar(Math.min(1, d / 0.8) / d);
    return true;
  }

  reset() { this.keys.clear(); this.held = this.swinging = false; this.goal = null; }
}
