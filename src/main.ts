import * as THREE from 'three';
import { Pipeline } from './render/pipeline';
import { U } from './render/material';
import { loadAssets } from './world/assets';
import { heightAt, TELEPORTER } from './world/layout';
import { SUN_RECT, sunMap } from './world/light';
import { buildTerrain } from './world/terrain';
import { buildFoliage, thinGrass } from './world/foliage';
import { buildCanyon } from './world/canyon';
import { buildProps, lampHead, LAMPS } from './world/props';
import { buildFallingLeaves, buildFx } from './world/fx';
import { CombatFx } from './world/combatfx';
import { FxPreview } from './dev/fxpreview';
import { Music } from './audio/music';
import { Hero } from './hero/hero';
import type { Move } from './hero/moves';
import { HealthBar } from './ui/healthbar';
import * as loading from './ui/loading';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const query = new URLSearchParams(location.search);
const previewFx = query.has('fx') || import.meta.env.VITE_FX === '1'; // practice targets for combat effects
const still = query.has('still'); // frames are requested one at a time by tools/shots.mjs

const renderer = (() => {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  } catch (e) {
    loading.fail('This browser could not start 3D graphics (WebGL 2). Try an up to date Chrome, Edge, Firefox or Safari with hardware acceleration on.');
    throw e;
  }
})();
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass encodes to sRGB itself
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0.42, 0.34, 0.42); // mist tone, so edges against the open drop blend without a dark outline
const camera = new THREE.PerspectiveCamera(27, 1, 4, 240);
const pipe = new Pipeline(renderer, 4);

// --- light rig: low amber sun, violet sky fill, rust bounce from the ground
const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.72, 0.46), 5.8);
const sunDir = new THREE.Vector3(0.62, 0.95, -0.12).normalize();
U.uSunDir.value.copy(sunDir);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 2.4;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(new THREE.Color(0.44, 0.42, 0.80), new THREE.Color(0.50, 0.23, 0.16), 0.72));

function environment() {
  // soft gradient studio so metal has something to reflect
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ vec3 d=normalize(p); vec3 c=mix(vec3(.30,.13,.09),vec3(.42,.36,.62),smoothstep(-.25,.35,d.y));
      c+=vec3(3.2,1.9,1.0)*pow(max(0.,dot(d,normalize(vec3(.62,.95,-.12)))),24.); c+=vec3(.7,.6,.9)*smoothstep(.55,.95,d.y); gl_FragColor=vec4(c,1.); }`,
  })));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture;
  g.dispose();
  return t;
}

const focus = new THREE.Vector3(), kick = new THREE.Vector3(); // kick: small camera push from hits
let zoom = 1;
const PITCH = THREE.MathUtils.degToRad(47), DIST = 33;
let pitch = PITCH; // only the test viewpoints lower the camera
function aim() {
  const d = DIST * zoom;
  camera.position.set(focus.x, focus.y + Math.sin(pitch) * d, focus.z + Math.cos(pitch) * d);
  camera.lookAt(focus);
  camera.position.add(kick);
  camera.updateMatrixWorld();
  // snap the shadow frustum to whole texels so edges do not crawl while walking
  const texel = 48 / 4096, right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sunDir).normalize(), up = new THREE.Vector3().crossVectors(sunDir, right);
  const p = focus.clone().add(new THREE.Vector3(0, 0, -2));
  const a = Math.round(p.dot(right) / texel) * texel, b = Math.round(p.dot(up) / texel) * texel, c = p.dot(sunDir);
  sun.target.position.copy(right.multiplyScalar(a).addScaledVector(up, b).addScaledVector(sunDir, c));
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 55);
  sun.target.updateMatrixWorld();
}

let scale = 1;
function resize() {
  const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio, 2) * scale;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  pipe.setSize(Math.floor(w * pr), Math.floor(h * pr));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

async function start() {
  const A = await loadAssets();
  await loading.arrived();
  U.uNoise.value = A.noise;
  U.uSunMap.value = sunMap();
  U.uSunRect.value.copy(SUN_RECT);
  scene.environment = environment();
  scene.environmentIntensity = 0.42;
  scene.add(buildTerrain(A), buildProps(A), buildCanyon(A), buildFoliage(A), buildFallingLeaves());
  const hero = new Hero(A, pipe);
  scene.add(hero.root);
  const healthBar = new HealthBar(hero.health, document.querySelector('#hint')!);
  const fx = buildFx(pipe);
  fx.add(hero.effects);
  const combat = new CombatFx(pipe, fx), preview = previewFx ? new FxPreview(A, scene, combat, hero) : null;

  const tp = new THREE.Vector3(TELEPORTER[0], heightAt(...TELEPORTER) + 1.5, TELEPORTER[1]);
  const blue = new THREE.PointLight(new THREE.Color(0.30, 0.50, 1.0), 95, 15, 1.8);
  blue.position.copy(tp);
  scene.add(blue);
  pipe.glows.push({ pos: tp.clone().setY(tp.y + 0.8), color: new THREE.Color(0.20, 0.30, 0.95), power: 0.075 });
  const lamps = LAMPS.map((l) => {
    const p = new THREE.PointLight(new THREE.Color(1.0, 0.45, 0.15), 26, 9, 1.8);
    p.position.copy(lampHead(l));
    scene.add(p);
    return p;
  });
  lamps.slice(0, 3).forEach((p) => pipe.glows.push({ pos: p.position, color: new THREE.Color(0.9, 0.34, 0.10), power: 0.035 }));

  resize();
  addEventListener('resize', resize);

  // --- input
  const keys = new Set<string>(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), mouse = new THREE.Vector2();
  let held = false, goal: THREE.Vector3 | null = null;
  const pick = () => { ray.setFromCamera(mouse, camera); goal = ray.ray.intersectPlane(ground, new THREE.Vector3()); };
  const point = (e: PointerEvent) => mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  canvas.addEventListener('pointerdown', (e) => { point(e); held = true; pick(); canvas.setPointerCapture(e.pointerId); document.querySelector<HTMLElement>('#hint')!.style.opacity = '0'; });
  canvas.addEventListener('pointermove', point);
  addEventListener('pointerup', () => { held = false; });
  addEventListener('blur', () => { keys.clear(); held = false; });
  const fps = document.querySelector<HTMLElement>('#fps')!;
  // temporary keys until enemies, potions and combat controls exist: moves on 1 to 4 and Space, H loses health, J heals
  const TRY: Record<string, Move | 'attack'> = { Digit1: 'attack', Digit2: 'whirl', Digit3: 'hit', Digit4: 'fall', Space: 'roll' };
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyF') fps.hidden = !fps.hidden;
    if (e.code === 'KeyH') hero.health.hit(8 + Math.random() * 14);
    if (e.code === 'KeyJ') hero.health.heal(25);
    if (TRY[e.code]) { e.preventDefault(); hero.act(TRY[e.code]); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo = THREE.MathUtils.clamp(zoomTo * Math.exp(e.deltaY * 0.001), 0.5, 1.35); }, { passive: false });
  let zoomTo = 1;
  const want = new THREE.Vector3();
  const steer = () => {
    const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    want.set(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), 0, k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'));
    if (want.lengthSq() > 0) { goal = null; return want.normalize(); }
    if (held) pick();
    if (goal) {
      want.set(goal.x - hero.pos.x, 0, goal.z - hero.pos.z);
      const d = want.length();
      if (d < 0.25) { goal = null; want.set(0, 0, 0); } else want.multiplyScalar(Math.min(1, d / 0.8) / d);
    }
    return want;
  };

  const follow = (dt: number) => {
    const k = 1 - Math.exp(-5.5 * dt);
    focus.x += (hero.pos.x + hero.vel.x * 0.18 - focus.x) * k;
    focus.z += (hero.pos.z + hero.vel.z * 0.18 - focus.z) * k;
    focus.y = 0.8;
    zoom += (zoomTo - zoom) * k;
  };
  let ticked = 0;
  const tick = (t: number) => {
    const dt = THREE.MathUtils.clamp(t - ticked, 0, 0.05);
    ticked = t;
    preview?.update(dt, t);
    combat.update(dt, t);
    kick.copy(combat.kick);
    U.uTime.value = t;
    U.uHero.value.copy(hero.pos);
    const flick = 0.9 + 0.1 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2);
    lamps.forEach((l, i) => { l.intensity = 26 * (flick + 0.04 * Math.sin(t * 13 + i * 2)); });
    blue.intensity = 95 * (0.94 + 0.06 * Math.sin(t * 3.1));
    aim();
    pipe.render(scene, fx, camera, focus);
  };

  if (still) {
    Object.assign(window, {
      fun: {
        THREE, renderer, scene, pipe, hero, healthBar, combat, preview, camera, sun, U, tick,
        /** Draws one frame looking at (x,z), leaving hero and effects as they are. Used by tools/fx.mjs. */
        frame(x: number, z: number, z1: number, t: number) { zoom = z1; focus.set(x, 0.8, z); tick(t); },
        /** Advances the live game by one frame, for filming: tools/film.mjs drives this instead of the clock. */
        step(dt: number, t: number, want: [number, number], act?: Move | 'attack', z?: number) {
          if (act) hero.act(act);
          if (z) zoomTo = z;
          const dir = new THREE.Vector3(want[0], 0, want[1]);
          hero.update(dt, t, preview?.steer(dir) ?? dir);
          follow(dt);
          tick(t);
        },
        /** Renders one deterministic frame: hero at (x,z) facing `h`, after running for `run` seconds and then playing `acts` ([time, move] pairs) for `after` seconds. */
        shot(o: { x: number; z: number; h?: number; run?: number; go?: number; dir?: number; acts?: [number, Move | 'attack'][]; after?: number; t?: number; zoom?: number; fx?: number; fz?: number; low?: number }) {
          const t = o.t ?? 12, d = o.dir ?? o.h ?? 2.2, run = o.run ?? 0, total = run + (o.after ?? 0), dir = new THREE.Vector3(Math.sin(d), 0, Math.cos(d)).multiplyScalar(o.go ?? 1), still = new THREE.Vector3();
          hero.place(o.x, o.z, o.h ?? 2.2);
          const n = Math.max(1, Math.round(total * 60)), acts = [...(o.acts ?? [])];
          for (let i = 0; i < n; i++) {
            while (acts.length && i / 60 >= acts[0][0]) hero.act(acts.shift()![1]);
            hero.update(1 / 60, t - (n - 1 - i) / 60, i / 60 < run ? dir : still, o.dir === undefined ? undefined : o.h);
          }
          zoom = o.zoom ?? 1;
          pitch = o.low ? THREE.MathUtils.degToRad(o.low) : PITCH;
          focus.set(o.fx ?? hero.pos.x, 0.8, o.fz ?? hero.pos.z);
          const t0 = performance.now();
          renderer.info.autoReset = false; renderer.info.reset();
          tick(t);
          renderer.getContext().finish();
          return { ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
        },
      },
    });
    loading.remove(); document.querySelector('#hint')!.remove();
    document.documentElement.dataset.ready = '1';
    return;
  }

  const music = new Music();
  if (query.has('debug')) Object.assign(window, { fun: { hero, music } });
  focus.set(hero.pos.x, 0.8, hero.pos.z);
  hero.pos.y = Hero.floor(hero.pos.x, hero.pos.z);
  let last = performance.now(), t = 5, acc = 0, frames = 0, slow = 0, lite = false;
  const loop = (now: number) => {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw);
    last = now; t += dt;
    hero.update(dt, t, preview?.steer(steer()) ?? steer());
    healthBar.update(dt, t);
    follow(dt);
    tick(t);
    acc += raw; frames++;
    if (acc > 0.75) {
      const f = frames / acc;
      fps.textContent = `${f.toFixed(0)} fps\n${canvas.width}×${canvas.height}`;
      // trade resolution for smoothness on slower machines
      slow = f < 48 ? slow + 1 : 0;
      if (slow >= 3 && scale > 0.5) { 
        scale = Math.max(0.5, scale * 0.85); slow = 0; resize();
        if (scale < 0.75 && !lite) { lite = true; thinGrass(0.55); sun.shadow.mapSize.set(2048, 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      }
      acc = frames = 0;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame((n) => { last = n; loop(n); loading.lift(); });
  const hint = document.querySelector<HTMLElement>('#hint')!;
  if (preview) hint.textContent = 'Plays by itself. Take over any time: 1 attack, 2 spin, 5 drop one of each rarity, WASD or click to walk.';
  setTimeout(() => { hint.style.opacity = '0'; }, 20000);
}

start().catch((e) => {
  console.error(e);
  loading.fail('The world could not load. Check your connection, then reload the page.');
});
