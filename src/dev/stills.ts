import * as THREE from 'three';
import type { Eye } from '../game/eye';
import type { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';

/** What the tools need from the game to draw one frame at a time. */
export interface StillRig {
  renderer: THREE.WebGLRenderer; eye: Eye; hero: Hero;
  /** Draws the game as it stands at time `t`. */ tick: (t: number) => void;
  /** Moves the live game on by `dt` seconds, with the hero walking along `want`. */ advance: (dt: number, t: number, want: THREE.Vector3) => void;
}

export interface ShotOptions { x: number; z: number; h?: number; run?: number; go?: number; dir?: number; acts?: [number, Move | 'attack'][]; after?: number; t?: number; zoom?: number; fx?: number; fz?: number; low?: number }

/** Ways to draw single frames on request, for the scripts in tools/. Part of `window.fun` on a page opened with `?still`. */
export const stills = ({ renderer, eye, hero, tick, advance }: StillRig) => ({
  /** Draws one frame looking at (x,z), leaving hero and effects as they are. Used by tools/fx.mjs. */
  frame(x: number, z: number, zoom: number, t: number) { eye.zoom = zoom; eye.jump(x, z); tick(t); },
  /** Advances the live game by one frame, for filming: tools/film.mjs drives this instead of the clock. */
  step(dt: number, t: number, want: [number, number], act?: Move | 'attack', zoom?: number) {
    if (act) hero.act(act);
    if (zoom) eye.chosen = zoom;
    advance(dt, t, new THREE.Vector3(want[0], 0, want[1]));
    tick(t);
  },
  /** Renders one deterministic frame: hero at (x,z) facing `h`, after running for `run` seconds and then playing `acts` ([time, move] pairs) for `after` seconds. */
  shot(o: ShotOptions) {
    const t = o.t ?? 12, d = o.dir ?? o.h ?? 2.2, run = o.run ?? 0, total = run + (o.after ?? 0), dir = new THREE.Vector3(Math.sin(d), 0, Math.cos(d)).multiplyScalar(o.go ?? 1), still = new THREE.Vector3();
    hero.place(o.x, o.z, o.h ?? 2.2);
    const n = Math.max(1, Math.round(total * 60)), acts = [...(o.acts ?? [])];
    for (let i = 0; i < n; i++) {
      while (acts.length && i / 60 >= acts[0][0]) hero.act(acts.shift()![1]);
      hero.update(1 / 60, t - (n - 1 - i) / 60, i / 60 < run ? dir : still, o.dir === undefined ? undefined : o.h);
    }
    eye.zoom = o.zoom ?? 1;
    eye.tilt(o.low);
    eye.jump(hero.pos.x, hero.pos.z);
    eye.focus.x = o.fx ?? eye.focus.x; eye.focus.z = o.fz ?? eye.focus.z;
    const t0 = performance.now();
    renderer.info.autoReset = false; renderer.info.reset();
    tick(t);
    renderer.getContext().finish();
    return { ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  },
});
