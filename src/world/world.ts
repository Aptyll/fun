import * as THREE from 'three';
import { sounds } from '../audio/ambience/sources';
import type { MapDef } from '../maps/map';
import { U, WITH } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { Rehearsal } from '../render/rehearse';
import { buildRain } from '../sky/rain';
import { Sky } from '../sky/sky';
import { arrived } from '../ui/loading';
import { loadAssets, ownedByKits } from './assets';
import { buildCauseway, causewayMist, deckPools } from './causeway';
import { lampHead } from './dress';
import { settleGrass } from './foliage';
import { buildFx } from './fx';
import { regather } from './herd';
import { behindVeil, build, inPassing, Land, type Pieces } from './land';
import { heightAt, TELEPORTER, useLayout } from './layout';
import { glowMap, sunMap } from './light';
import { buildTerrain } from './terrain';
import { buildLamplight } from '../village/lamplight';
import { glassOf, Village } from '../village/village';
import { Wildlife } from '../wildlife';

/** A map: its solid scenery, its glow layer and its lights. The hero stands in one at a time; the next can be made ready meanwhile, see `prepare()`. */
export class World {
  readonly solid = new THREE.Group();
  glow!: THREE.Group;
  wildlife!: Wildlife;
  private fires: THREE.PointLight[] = [];
  readonly sky: Sky;
  /** The village on this map, if it has one. */
  village: Village | null = null;
  /** How brightly each lamp burns, then each lantern: 1 is lit, 0 is dark. Quests change it. The lanterns' light on the ground is baked as one, so turn those up and down together. */
  readonly lit: { value: number }[];
  /** The flame in the glass of each of those, and its halo, on top of `lit`: 0 leaves only the warm light on the ground, so a lamp reads as unlit without darkening the map. */
  readonly flame: { value: number }[];
  /** A scene is moving the line between lit and dark lanterns by itself. */
  sweep = false;
  private burn: { value: number }[]; // `flame`, held back where a village sleeps: its road lamps wake with it
  private rain!: THREE.Group;
  private lampGlow: Pipeline['glows'] = [];
  private portalGlow!: Pipeline['glows'][number];
  private glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []; // lamp models that can go dark
  private blue = new THREE.PointLight(new THREE.Color(0.30, 0.50, 1.0), 95, 15, 1.8);
  private readonly land = new Land();
  private maps: (THREE.Texture | null)[] = []; // baked for this land alone
  private static here: World | null = null;
  private gone = false;
  private asking: Promise<unknown> = Promise.resolve(); // shaders the driver is still building
  /** 0 to 1 while the teleporter gathers itself for a jump. */
  charge = 0;
  /** How far the teleporter should dim itself, 0 to 1, where another light has to lead. It works all the same. */
  rest = 0;

  private constructor(readonly map: MapDef, private pipe: Pipeline, private A: Awaited<ReturnType<typeof loadAssets>>) {
    this.lit = [...map.lamps, ...(map.lanterns ?? [])].map(() => ({ value: 1 }));
    this.flame = this.lit.map(() => ({ value: 1 }));
    this.burn = map.village ? this.lit.map(() => ({ value: 0 })) : this.flame;
    this.sky = new Sky(map);
  }

  private *make(): Pieces<void> {
    const { map, pipe, A } = this, mood = this.sky.live;
    useLayout(map.layout);
    this.shine(this.sky);
    U.uEdgeDir.value.set(...(map.edgeFrom ?? [0.62, 0.42, -0.66]));
    U.uSoilMean.value = map.soilMean ?? 0.19;
    U.uPad.value.set(TELEPORTER[0], 0, TELEPORTER[1]);
    U.uNoise.value = A.noise;
    const roads = Object.values(map.roads ?? {});
    U.uSunMap.value = yield* sunMap([...map.pools, ...roads.flatMap(deckPools)], map.sunRect, map.lanterns, map.lampReach);
    const pools = typeof map.glowPools === 'function' ? yield* map.glowPools() : map.glowPools;
    U.uGlowMap.value = pools?.length ? yield* glowMap(pools, map.sunRect) : null;
    WITH.village = !!map.village;
    yield;
    const [x, z, w, d] = map.sunRect;
    U.uSunRect.value.set(x, z, 1 / w, 1 / d);
    this.solid.add(yield* buildTerrain(A, map.bounds, map.ground, map.skin?.dress?.ground));
    this.maps = [U.uSunMap.value, U.uGlowMap.value, U.uGroundMap.value, U.uPathMap.value];
    yield;
    this.solid.add(...yield* map.build(A));
    yield;
    for (const c of roads) { this.solid.add(buildCauseway(A, c)); yield; }
    for (const [x, , z] of map.fires ?? []) sounds('lamp', x, z);
    this.solid.traverse((o) => { if (o.userData.lamp !== undefined) this.glass[o.userData.lamp] = o as (typeof this.glass)[number]; });
    const reach = map.lampReach, lanterns = map.lanterns ?? [], fires = (map.fires ?? []).map(([x, y, z]) => new THREE.Vector3(x, heightAt(x, z) + y, z));
    const heads = map.lamps.map((l) => lampHead(l, reach)), at = [...heads, ...fires];
    this.glow = yield* buildFx(pipe, [...heads, ...lanterns.map((l) => lampHead(l, reach)), ...fires], map.pools, mood.glimmer, this.lit, this.burn);
    this.glow.add((this.rain = buildRain(pipe)));
    for (const c of roads) this.glow.add(causewayMist(pipe, c, mood.pale));
    yield;
    if (map.air) this.glow.add(...yield* map.air(A, pipe));
    yield;
    if (map.village) {
      this.village = new Village(map.id, map.village, pipe, this.sky, this.solid, yield* buildLamplight(pipe.renderer, this.solid, glassOf(map.village)));
      this.glow.add(this.village.glow);
      this.shine(this.sky); // a sleeping village keeps to its own hour, which the sky learned only now
      yield;
    }
    this.wildlife = new Wildlife(map.wildlife, pipe);
    this.solid.add(this.wildlife.solid);
    this.glow.add(this.wildlife.glow);

    const tp = new THREE.Vector3(TELEPORTER[0], heightAt(...TELEPORTER) + 1.5, TELEPORTER[1]);
    this.blue.position.copy(tp);
    this.solid.add(this.blue);
    this.portalGlow = { pos: tp.clone().setY(tp.y + 0.8), color: new THREE.Color(0.20, 0.30, 0.95), power: 0.075 };
    this.fires = at.map((v) => {
      const p = new THREE.PointLight(mood.lamp, mood.lampPower, 9, 1.8);
      p.position.copy(v);
      this.solid.add(p);
      return p;
    });
    this.lampGlow = this.fires.slice(0, 3).map((p) => ({ pos: p.position, color: new THREE.Color(0.9, 0.34, 0.10), power: 0.035 }));
  }

  /** Builds a map behind the loading screen and makes it the one being played. */
  static async load(map: MapDef, pipe: Pipeline) {
    const A = await loadAssets(map.skin);
    await arrived();
    const w = new World(map, pipe, A);
    await build(w.land, w.make(), behindVeil);
    w.arrive();
    return w;
  }

  /**
   * Builds a map in passing, while another is played. Nothing of it shows or counts until `arrive()`, which takes no time to speak of.
   * `stop` calls it off, and what was built so far is freed. `pace` decides how much of each frame it may take.
   */
  static async prepare(map: MapDef, pipe: Pipeline, stop?: AbortSignal, pace = inPassing) {
    const w = new World(map, pipe, await loadAssets(map.skin));
    try { await build(w.land, w.make(), pace, stop); } catch (e) { w.dispose(); throw e; }
    return w;
  }

  /**
   * Builds this map's shaders and sends it to the graphics card in passing, so that its first frame is like any other. Call it once everything has
   * been added. `scene` is the one `solid` will join; the old map is taken to have left it by then. `lamps` is how many people will carry onto it later.
   */
  async rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, stop?: AbortSignal, pace = inPassing, lamps = 0) {
    const show = new Rehearsal(renderer, this.pipe, this.solid, this.glow, scene, World.here?.solid, this.maps, lamps);
    try {
      await build(this.land, show.callUp(), pace, stop);
      await show.ready(stop);
      await build(this.land, show.walkThrough(), pace, stop);
    } finally { this.asking = show.built(); show.dispose(); }
  }

  /** Makes this the land that is walked, heard and drawn. Whoever calls it puts `solid` and `glow` in their scenes. */
  arrive() {
    const { pipe } = this, from = World.here, had = U.uGlowMap.value !== null, slept = WITH.village;
    this.land.enter();
    World.here = this;
    if (from?.gone) from.forget();
    if (had !== (U.uGlowMap.value !== null) || slept !== WITH.village) this.A.hero.mat.needsUpdate = true; // the one material that outlives a map
    U.uLife.value = 1;
    pipe.glows = [this.portalGlow, ...this.lampGlow];
    pipe.setMood(this.sky.live); pipe.setMist(this.map.mist);
    settleGrass(); regather();
    this.sky.advance(0); // the day has gone on since this was built
    this.shine(this.sky);
  }

  /** Runs `job` as if the hero stood here already, to add things to a map that is being made ready. It must not wait for anything. */
  within<T>(job: () => T): T { return this.land.within(job); }

  /** Where a lamp or lantern stands. */
  private post(i: number): [number, number] { const { lamps, lanterns = [] } = this.map, [x, z] = lamps[i] ?? lanterns[i - lamps.length]; return [x, z]; }

  /** Hands the current mood to the shared material values. */
  private shine({ live: m, weather: w }: Sky) {
    U.uSunDir.value.set(...m.sunDir).normalize();
    U.uThrough.value.copy(m.through);
    U.uRimTint.value.copy(m.rim);
    U.uEnvTint.value.copy(m.envTint);
    U.uEdge.value.copy(m.edge);
    U.uEdgeBack.value.copy(m.edgeBack);
    U.uAirlit.value.copy(m.airlit);
    U.uEmber.value.copy(m.ember);
    U.uLantern.value.copy(m.lamp).multiplyScalar(m.lanternPower);
    const { lamps, lanterns = [], lastLight = -999 } = this.map, first = this.lit[lamps.length]?.value ?? 1;
    if (!this.sweep) U.uLit.value.set(lastLight, first, lastLight > -999 ? this.lit[lamps.length + lanterns.length - 1].value : first);
    U.uWind.value.set(w.gust, w.run);
    U.uRain.value = w.rain; U.uWet.value = w.wet; U.uGleam.value.copy(m.pale); U.uFog.value = w.fog;
    U.uVeil.value = Math.max(this.map.veil ?? 0, w.fog * (0.55 + 0.35 * this.sky.share('night')));
  }

  update(dt: number, t: number, hero: THREE.Vector3) {
    this.map.live?.(dt, hero, this.sky, this.village);
    this.village?.update(dt, t);
    if (this.village) this.burn.forEach((b, i) => { b.value = this.flame[i].value * this.village!.wokenAt(...this.post(i)); });
    this.shine(this.sky);
    this.rain.visible = this.sky.weather.rain > 0;
    U.uCharge.value = this.charge;
    U.uRest.value += ((this.charge > 0 ? 0 : this.rest) - U.uRest.value) * (1 - Math.exp(-2.5 * dt));
    this.portalGlow.power = 0.075 * (1 - 0.85 * U.uRest.value);
    if (this.village) this.wildlife.asleep = !this.village.awake;
    this.wildlife.update(t);
    const flick = 0.9 + 0.1 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2), power = this.sky.live.lampPower;
    const lamps = this.map.lamps.length, lit = (i: number) => (i < lamps ? this.lit[i].value * (this.village?.wokenAt(...this.post(i)) ?? 1) : 1); // open fires never go out
    this.lampGlow.forEach((g, i) => { g.power = (0.035 * power * lit(i)) / this.map.mood.lampPower; });
    this.fires.forEach((l, i) => { l.color.copy(this.sky.live.lamp); l.intensity = lit(i) * power * (flick + 0.04 * Math.sin(t * 13 + i * 2)); });
    this.glass.forEach((m, i) => { m.material.emissiveIntensity = 1.25 * this.lit[i].value * this.burn[i].value; });
    this.blue.intensity = 95 * (0.94 + 0.06 * Math.sin(t * 3.1)) * (1 + 5 * this.charge * this.charge) * (1 - 0.8 * U.uRest.value);
  }

  /** Frees a map that was made ready in vain, once nothing is being built for it any more. */
  async spoil() { await this.asking; this.dispose(); }

  /** Frees everything this map put on the graphics card. Model kits stay, since the next map shares most of them. */
  dispose() {
    for (const root of [this.solid, this.glow]) {
      if (!root) continue; // called off half way
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (!(o instanceof THREE.Mesh)) return;
        if (!ownedByKits(o.geometry)) o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) if (!m.userData.everywhere) m.dispose();
      });
    }
    this.gone = true;
    if (World.here !== this) this.forget(); // else the hero still stands in its light until the next one arrives
  }

  private forget() {
    for (const t of this.maps) t?.dispose();
    this.maps = [];
    this.village?.dispose();
  }
}
