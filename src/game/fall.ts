import * as THREE from 'three';
import type { Hero } from '../hero/hero';
import { DUSK, ember, gather, type Spot, thin } from '../ui/between';
import type { Combat } from './combat';
import type { Eye } from './eye';

const DIM = 1.3, CLOSE = 1.1, MOVE = 2.7, RISE = 3.0; // seconds after the fall: dusk draws in, for so long; the hero is carried back, he gets up

const CSS = `
#fallen { position: fixed; inset: 0; z-index: 9; transition: background-color .35s; overflow: hidden; pointer-events: none; text-align: center; color: #ffd9a4; font: 500 24px/1.4 Alegreya, Georgia, serif; }
#fallen.shut { background-color: rgb(${DUSK[2].join(' ')}); transition-duration: .2s; }
#fallen .last { position: absolute; }
#fallen p { position: absolute; left: 0; right: 0; margin: 0; text-shadow: 0 1px 8px #1b1025; opacity: 0; transition: opacity .7s; }
#fallen.on p { opacity: 1; }
#fallen .ember { opacity: 0; transition: opacity .6s, transform .6s ease-out; }
#fallen.on .ember { opacity: 1; }`;

/** What happens at zero health: he falls, dusk closes round his last ember, and he rises from it at the entrance of the map with everything he carried. */
export class Fall {
  private veil = document.createElement('div');
  private words = document.createElement('p');
  private last = document.createElement('div');
  private fire = ember();
  private dusk: Promise<HTMLElement> | null = null;
  private since = -1; // real seconds since the fall, or -1 while standing

  /** `carry` puts the hero and camera back at the way in. */
  constructor(private fight: Combat, private hero: Hero, private eye: Eye, private carry: () => void) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.veil.id = 'fallen';
    this.veil.setAttribute('role', 'status');
    this.last.className = 'last';
    this.last.append(this.fire.root);
    this.veil.append(this.last, this.words);
    document.body.append(this.veil);
    fight.on('death', (h) => { if (h.target === hero) { this.since = 0; fight.linger(0.9); } });
    fight.on('revive', () => this.burst());
  }

  /** `dt` is real time, so slow motion does not stretch the wait. */
  update(dt: number) {
    if (this.since < 0) return;
    const was = this.since, now = (this.since += dt), at = (s: number) => was < s && now >= s;
    if (at(DIM)) {
      const spot = this.stand();
      this.fire.grow(0);
      this.words.textContent = 'The ember still burns';
      this.dusk = gather(this.veil, DUSK, spot, CLOSE * 1000);
      this.veil.append(this.last, this.words); // over the dusk
      this.veil.classList.add('on');
    }
    if (at(MOVE - 0.25)) this.veil.classList.add('shut'); // nobody sees the ground change
    if (at(MOVE)) { this.carry(); this.fire.grow(1); }
    if (at(RISE)) { this.since = -1; this.hero.act('rise'); this.open(); }
  }

  /** Puts the fire where the hero is in the picture, and the words below. */
  private stand(): Spot {
    const spot = this.eye.spot(this.hero.pos);
    this.last.style.left = `${spot.x}px`; this.last.style.top = `${spot.y}px`;
    this.words.style.top = `${Math.min(spot.y + 84, innerHeight - 60)}px`;
    return spot;
  }

  private open() {
    const { dusk } = this;
    this.dusk = null;
    this.veil.classList.remove('on', 'shut');
    void thin(this.veil, DUSK, this.stand(), 1200);
    this.veil.append(this.last, this.words);
    void dusk?.then((d) => d.remove());
  }

  /** Getting up pushes back anything that waited there. */
  private burst() {
    const { hero, fight } = this;
    for (const f of fight.within('enemy', hero.pos, 4)) fight.strike(f, { from: hero, damage: 1, kind: 'rise', push: 10, power: 1.5, echo: true, dir: new THREE.Vector3().subVectors(f.pos, hero.pos).setY(0.1) });
  }
}
