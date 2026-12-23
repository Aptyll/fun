import * as THREE from 'three';
import type { Hero } from '../hero/hero';
import type { Combat } from './combat';

const DIM = 1.5, MOVE = 2.7, RISE = 3.0; // seconds after the fall: the view darkens, the hero is carried back, he gets up

const CSS = `
#fallen { position: fixed; inset: 0; display: grid; place-content: center; pointer-events: none; opacity: 0; transition: opacity 1s; text-align: center;
  background: radial-gradient(ellipse at center, #1a1119d0 0%, #120b12fa 60%); color: #ffcf8f; font: 500 24px/1.4 Georgia, serif; letter-spacing: .08em; }
#fallen.on { opacity: 1; }`;

/** What happens at zero health: he falls, the view dims, and he rises again at the entrance of the map with everything he carried. */
export class Fall {
  private veil = document.createElement('div');
  private since = -1; // real seconds since the fall, or -1 while standing

  /** `carry` puts the hero and camera back at the way in. */
  constructor(private fight: Combat, private hero: Hero, private carry: () => void) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.veil.id = 'fallen';
    this.veil.setAttribute('role', 'status');
    document.body.append(this.veil);
    fight.on('death', (h) => { if (h.target === hero) { this.since = 0; fight.linger(0.9); } });
    fight.on('revive', () => this.burst());
  }

  /** `dt` is real time, so slow motion does not stretch the wait. */
  update(dt: number) {
    if (this.since < 0) return;
    const was = this.since, now = (this.since += dt), at = (s: number) => was < s && now >= s;
    if (at(DIM)) { this.veil.textContent = 'The ember still burns'; this.veil.classList.add('on'); }
    if (at(MOVE)) this.carry();
    if (at(RISE)) { this.since = -1; this.veil.classList.remove('on'); this.hero.act('rise'); }
  }

  /** Getting up pushes back anything that waited there. */
  private burst() {
    const { hero, fight } = this;
    for (const f of fight.within('enemy', hero.pos, 4)) fight.strike(f, { from: hero, damage: 1, kind: 'rise', push: 10, power: 1.5, echo: true, dir: new THREE.Vector3().subVectors(f.pos, hero.pos).setY(0.1) });
  }
}
