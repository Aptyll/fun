import * as THREE from 'three';
import type { MapDef } from '../maps/map';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { arrived } from '../ui/loading';
import { loadAssets, ownedByKits } from './assets';
import { lampHead } from './dress';
import { forgetGrass } from './foliage';
import { buildFx } from './fx';
import { heightAt, TELEPORTER, useLayout } from './layout';
import { sunMap } from './light';
import { CRACKS } from './paving';
import { buildTerrain } from './terrain';

/** The map being played: its solid scenery, its glow layer and its lights. Only one exists at a time. */
export class World {
  readonly solid = new THREE.Group();
  readonly glow: THREE.Group;
  private fires: THREE.PointLight[];
  private blue = new THREE.PointLight(new THREE.Color(0.30, 0.50, 1.0), 95, 15, 1.8);
  private sunMap: THREE.DataTexture;
  /** 0 to 1 while the teleporter gathers itself for a jump. */
  charge = 0;

  private constructor(readonly map: MapDef, pipe: Pipeline, A: Awaited<ReturnType<typeof loadAssets>>) {
    const { mood } = map;
    useLayout(map.layout);
    CRACKS.length = 0;
    forgetGrass();
    U.uSunDir.value.set(...mood.sunDir).normalize();
    U.uThrough.value.copy(mood.through);
    U.uRimTint.value.copy(mood.rim);
    U.uEdgeDir.value.set(...mood.edge);
    U.uSoilMean.value = map.soilMean ?? 0.19;
    U.uPad.value.set(TELEPORTER[0], 0, TELEPORTER[1]);
    U.uNoise.value = A.noise;
    U.uSunMap.value = this.sunMap = sunMap(map.pools, map.sunRect);
    const [x, z, w, d] = map.sunRect;
    U.uSunRect.value.set(x, z, 1 / w, 1 / d);
    this.solid.add(buildTerrain(A, map.bounds, map.ground, map.soil), ...map.build(A));
    const at = [...map.lamps.map((l) => lampHead(l, map.lampReach)), ...(map.fires ?? []).map(([x, y, z]) => new THREE.Vector3(x, heightAt(x, z) + y, z))];
    this.glow = buildFx(pipe, at, map.pools, mood.glimmer);
    if (map.air) this.glow.add(...map.air(pipe, A));

    const tp = new THREE.Vector3(TELEPORTER[0], heightAt(...TELEPORTER) + 1.5, TELEPORTER[1]);
    this.blue.position.copy(tp);
    this.solid.add(this.blue);
    pipe.glows.length = 0;
    pipe.glows.push({ pos: tp.clone().setY(tp.y + 0.8), color: new THREE.Color(0.20, 0.30, 0.95), power: 0.075 });
    this.fires = at.map((v) => {
      const p = new THREE.PointLight(mood.lamp, mood.lampPower, 9, 1.8);
      p.position.copy(v);
      this.solid.add(p);
      return p;
    });
    this.fires.slice(0, 3).forEach((p) => pipe.glows.push({ pos: p.position, color: new THREE.Color(0.9, 0.34, 0.10), power: 0.035 }));
    pipe.setMood(mood);
  }

  static async load(map: MapDef, pipe: Pipeline) {
    const A = await loadAssets(map.skin);
    await arrived();
    return new World(map, pipe, A);
  }

  update(dt: number, t: number, hero: THREE.Vector3) {
    this.map.live?.(dt, hero);
    U.uCharge.value = this.charge;
    const flick = 0.9 + 0.1 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2), power = this.map.mood.lampPower;
    this.fires.forEach((l, i) => { l.intensity = power * (flick + 0.04 * Math.sin(t * 13 + i * 2)); });
    this.blue.intensity = 95 * (0.94 + 0.06 * Math.sin(t * 3.1)) * (1 + 5 * this.charge * this.charge);
  }

  /** Frees everything this map put on the graphics card. Model kits stay, since the next map shares most of them. */
  dispose() {
    for (const root of [this.solid, this.glow]) {
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (!(o instanceof THREE.Mesh)) return;
        if (!ownedByKits(o.geometry)) o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
      });
    }
    this.sunMap.dispose();
    U.uGroundMap.value?.dispose();
    U.uPathMap.value?.dispose();
  }
}
