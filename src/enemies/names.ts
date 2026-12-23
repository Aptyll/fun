import * as THREE from 'three';
import type { Enemy } from './enemy';
import { TINT } from './powers';

const FOR = 4.5, FAR = 15; // seconds a name stays, and how close its owner has to be to be introduced

const CSS = `
.elite { position: fixed; left: 0; top: 0; pointer-events: none; white-space: nowrap; font: 600 calc(19px * var(--text-size, 1))/1.2 var(--text, Georgia, serif); letter-spacing: .04em; text-shadow: 0 1px 2px #000, 0 0 9px #000d, 0 0 3px #000; opacity: 0; transition: opacity .35s; will-change: transform; }
`;

/** Says an elite's name over its head for a few seconds when it first turns on the hero: its first word tells which power it has. */
export class Names {
  private layer = document.createElement('div');
  private shown = new Map<Enemy, { el: HTMLElement; until: number }>();
  private met = new WeakSet<Enemy>();

  constructor(private camera: THREE.Camera) {
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.append(css);
    document.body.querySelector('#veil')?.before(this.layer);
  }

  update(t: number, crowd: readonly Enemy[], hero: { x: number; z: number }) {
    for (const e of crowd) {
      if (!e.power || !e.hunting || e.hidden || this.met.has(e) || Math.hypot(e.pos.x - hero.x, e.pos.z - hero.z) > FAR) continue;
      this.met.add(e);
      const el = document.createElement('div'), word = (s: string) => s[0].toUpperCase() + s.slice(1);
      el.className = 'elite';
      el.textContent = `${word(e.power.name)} ${word(e.kind)}`;
      el.style.color = `#${TINT[e.power.name].clone().lerp(new THREE.Color(1, 1, 1), 0.45).getHexString()}`;
      this.layer.append(el);
      this.shown.set(e, { el, until: t + FOR });
    }
    const p = new THREE.Vector3();
    for (const [e, s] of this.shown) {
      if (t > s.until + 0.5) { s.el.remove(); this.shown.delete(e); continue; }
      p.copy(e.pos).setY(e.pos.y + e.height + 0.95).project(this.camera);
      s.el.style.transform = `translate(${(((p.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - p.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      s.el.style.opacity = t < s.until && e.hunting && !e.hidden ? '1' : '0';
    }
  }

  clear() { for (const s of this.shown.values()) s.el.remove(); this.shown.clear(); }
}
