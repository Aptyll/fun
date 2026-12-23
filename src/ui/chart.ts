import * as THREE from 'three';
import type { Explored } from '../game/explored';
import type { Hero } from '../hero/hero';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { heightAt, OUTLINE, TELEPORTER } from '../world/layout';
import type { World } from '../world/world';
import css from './chart.css?inline';
import { busy, close, isOpen, open } from './screens';

const style = document.createElement('style');
style.textContent = css;
document.head.append(style);

/** How steeply the map looks down, and how much of the picture the land may fill. */
const TILT = THREE.MathUtils.degToRad(63), FILL = 0.9;

export interface ChartRig {
  pipe: Pipeline; scene: THREE.Scene; fx: THREE.Scene; hero: Hero; explored: Explored; world(): World;
  /** Hides whoever hunts the hero while the land is drawn: a map does not tell where they wait. */ hush(on: boolean): void;
  /** People worth finding, by name. */ people(): { name: string; x: number; z: number }[];
  /** The next step of the quest, and where it is if that is known. */ goal(): { aim: string; at: { x: number; z: number } | null };
}

/**
 * The map of the land the hero stands in. It is no drawing: it is the land itself, seen from high above and lit as it is right now, with the mist
 * lying over everything the hero has not reached. The land is drawn once when it opens; after that only the mist moves, which costs little.
 */
export class Chart {
  private root = document.createElement('section');
  private cam = new THREE.PerspectiveCamera(27, 1, 20, 420);
  private look = new THREE.Vector3();
  private size = new THREE.Vector2();
  private fresh = true; private passed = 0; private was = 0; private t0 = 0;

  constructor(private rig: ChartRig) {
    this.root.dataset.screen = 'chart';
    this.root.id = 'chart';
    addEventListener('resize', () => { this.fresh = true; });
  }

  get on() { return isOpen(this.root); }
  toggle() { if (this.on) this.close(); else if (!busy()) this.open(); }

  open() {
    const { map } = this.rig.world();
    this.root.setAttribute('aria-label', `Map of ${map.name}`);
    this.root.innerHTML = `<h2>${map.name}</h2><p class="chart-aim"></p><div class="chart-marks"></div><button class="ui-item ui-small" data-back>Back</button>`;
    this.root.querySelector<HTMLElement>('[data-back]')!.onclick = () => this.close();
    this.root.querySelector('.chart-aim')!.textContent = this.rig.goal().aim;
    this.fresh = true; this.passed = 0; this.was = 0; this.t0 = U.uTime.value;
    open(this.root, { back: () => this.close() });
  }

  close() { close(this.root); this.root.remove(); this.fresh = true; }

  /** Draws it, `now` in milliseconds. The game itself stands still meanwhile. */
  draw(now: number) {
    const { pipe, scene, fx, hero, explored } = this.rig, dt = this.was ? Math.min(0.1, (now - this.was) / 1000) : 0;
    this.was = now; this.passed += dt;
    explored.clear(dt, hero.pos.x, hero.pos.z, this.passed);
    pipe.size(this.size);
    if (this.fresh) this.aim();
    U.uTime.value = this.t0 + this.passed; // wind stands still, the mist drifts on
    pipe.mist.chart = explored;
    if (this.fresh) this.rig.hush(true);
    pipe.render(scene, fx, this.cam, this.look, !this.fresh);
    if (this.fresh) this.rig.hush(false);
    pipe.mist.chart = null;
    if (this.fresh) this.mark();
    this.fresh = false;
  }

  /** Far enough up that all of the land is in the picture. */
  private aim() {
    const { cam, look } = this, xs = OUTLINE.map((p) => p[0]), zs = OUTLINE.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    cam.aspect = this.size.x / this.size.y;
    const up = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), d = Math.max((x1 - x0) / 2 / (up * cam.aspect), ((z1 - z0) / 2 * Math.sin(TILT) + 4) / up) / FILL + (z1 - z0) / 2 * Math.cos(TILT);
    look.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    cam.position.set(look.x, look.y + Math.sin(TILT) * d, look.z + Math.cos(TILT) * d);
    cam.near = Math.max(4, d - 80); cam.far = d + 120;
    cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  private mark() {
    const { hero, explored, people } = this.rig, { map, village } = this.rig.world(), box = this.root.querySelector<HTMLElement>('.chart-marks')!, v = new THREE.Vector3();
    box.textContent = '';
    const put = (kind: string, x: number, z: number, text = '', always = false) => {
      if (!always && !explored.has(x, z)) return;
      v.set(x, heightAt(x, z) + 1, z).project(this.cam);
      const m = document.createElement('div');
      m.className = `chart-mark chart-${kind}`; m.style.left = `${(v.x * 50 + 50).toFixed(2)}%`; m.style.top = `${(50 - v.y * 50).toFixed(2)}%`;
      m.innerHTML = `${SIGNS[kind] ?? ''}${text ? `<span>${text}</span>` : ''}`;
      box.append(m);
      return m;
    };
    put('portal', ...TELEPORTER, 'Teleporter');
    if (map.way) put('portal', map.way.x, map.way.z, 'The way on');
    if (village) put(village.lit ? 'lit' : 'lamp', village.lamp.x, village.lamp.z, 'Great lamp', true);
    for (const p of people()) put('person', p.x, p.z, p.name);
    const { at } = this.rig.goal();
    if (at) put('goal', at.x, at.z, '', true); // also in the mist: it says where to go, and nothing about what is there
    const you = put('hero', hero.pos.x, hero.pos.z, '', true)!;
    you.querySelector('svg')!.style.transform = `rotate(${(180 - THREE.MathUtils.radToDeg(hero.heading)).toFixed(0)}deg)`;
  }
}

const SIGNS: Record<string, string> = {
  hero: '<svg viewBox="-12 -12 24 24"><path d="M0 -10L8 9L0 5L-8 9Z"/></svg>',
  portal: '<svg viewBox="-10 -10 20 20"><circle r="7"/><circle r="2.6"/></svg>',
  lamp: '<svg viewBox="-9 -12 18 24"><path d="M-5 -5L-7 -8H7L5 -5V5H-5ZM-3 5V10H3V5"/></svg>',
  lit: '<svg viewBox="-9 -12 18 24"><path d="M-5 -5L-7 -8H7L5 -5V5H-5ZM-3 5V10H3V5"/></svg>',
  goal: '<svg viewBox="-12 -12 24 24"><path d="M0 -11Q1.6 -1.6 11 0Q1.6 1.6 0 11Q-1.6 1.6 -11 0Q-1.6 -1.6 0 -11Z"/></svg>',
  person: '<svg viewBox="-8 -8 16 16"><path d="M0 -6L6 0L0 6L-6 0Z"/></svg>',
};
