import * as THREE from 'three';
import type { Action, Input, Source } from './input';

const KEYS: Record<string, Action> = { Digit1: 'attack', Digit2: 'skill1', Space: 'dodge' };

/** Keyboard and mouse: WASD or arrows, click or hold to walk there. */
export class Desktop implements Source {
  readonly device = 'desktop';
  private keys = new Set<string>();
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mouse = new THREE.Vector2();
  private held = false;
  private goal: THREE.Vector3 | null = null;

  constructor(private input: Input, view: HTMLElement, private camera: THREE.Camera) {
    const point = (e: PointerEvent) => this.mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // fingers belong to touch.ts
      input.use('desktop');
      if (input.paused) return;
      point(e); this.held = true; this.pick();
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') point(e); });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') this.held = false; });
    addEventListener('keydown', (e) => {
      input.use('desktop');
      this.keys.add(e.code);
      const a = KEYS[e.code];
      if (!a || e.repeat || input.paused) return; // menus keep Space and the rest for their own buttons
      e.preventDefault();
      input.press(a, 'desktop');
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (KEYS[e.code]) input.release(KEYS[e.code]); });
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

  reset() { this.keys.clear(); this.held = false; this.goal = null; }
}
