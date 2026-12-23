import * as THREE from 'three';
import { patch, twin, U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { type Assets, forget, type Kit, kit } from '../world/assets';
import { tinyTree } from '../world/canyon';
import { additive, painted } from '../world/fx';
import { heightAt, noise2, rng } from '../world/layout';
import { place } from '../world/scatter';
import { drop } from './lights';

// What the opening puts into the Amber Cliffs while it plays: a laid table at the end of the road, Maren, and Hearthwick on its hill across the mist.

/** The models, once for things near by and once for the far hill, which no sun pool reaches. */
export interface HearthKit { near: Kit; far: Kit }
let coming: Promise<HearthKit> | null = null;
/** The models, once `fetchHearth` is through. */
export let hearthKit: HearthKit | null = null;
/** Downloads the models of the opening (public/models/hearth.glb). Safe to call often. */
export const fetchHearth = () => (coming ??= Promise.all([kit('hearth', { ground: 0.1, rim: 0.5, lit: 0.6 }, 0, true), kit('hearth', { open: true, rim: 0.3 }, 0, true)])
  .then(([near, far]) => (hearthKit = { near, far }), (e) => { coming = null; throw e; }));
/** Frees them again, since the opening plays once. */
export function forgetHearth() { if (coming) { coming = hearthKit = null; forget('hearth'); } }

/** The village in the distance: middle of its hill, and how large it is built. */
const HILL = { x: -152, y: -7, z: 4 };
/** Its houses: model, x and z from the great lamp, heading, and which of the four parts of the village goes dark with it. */
const HOUSES: [string, number, number, number, number][] = [
  ['belfry', -7, -9.5, 1.2, 2], ['house1', -8, 6.5, 1.9, 1], ['house0', 1.5, -11, 1.3, 1], ['house1', 5.5, 10, 1.75, 2], ['house2', 8, -5.5, 1.45, 0], ['house0', 9.5, 3.2, 1.7, 3],
  ['house2', 11, 13.5, 1.9, 0], ['house0', 9, -14, 1.2, 3], ['house2', -2, 15, 2.1, 3], ['house1', -14, -1.5, 1.6, 0], ['house2', 3, -18.5, 1.0, 2], ['house0', -9, 17, 2.0, 0],
];
/** Where the table stands. */
const TABLE = { x: -57.0, z: 6.5, turn: 1.40 };

const V = new THREE.Vector3();

export class Hearth {
  readonly solid = new THREE.Group();
  readonly glow = new THREE.Group();
  readonly wick: THREE.Vector3;
  readonly lamp = new THREE.Vector3(HILL.x, HILL.y + 11.5, HILL.z);
  readonly maren = new THREE.Group();
  /** The light Maren carries. */
  readonly carried = new THREE.Vector3();
  private lights: THREE.MeshStandardMaterial[] = [];
  private flames: { candle: THREE.MeshStandardMaterial; hand: THREE.MeshStandardMaterial };
  private own: (THREE.Mesh | THREE.InstancedMesh)[] = [];
  private lantern = new THREE.Group();
  private halo = { uLamp: { value: 0 }, uTown: { value: 0 }, uVeil: { value: 0 }, uFar: { value: new THREE.Vector3() }, uTone: { value: new THREE.Color() } };
  private sky = { uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uStars: { value: 0 } };

  constructor({ near, far }: HearthKit, A: Assets, pipe: Pipeline) {
    const add = (k: Kit, name: string, at: THREE.Matrix4, mat: THREE.Material = k.mat, to: THREE.Object3D = this.solid) => {
      const m = new THREE.Mesh(k.geo[name], mat);
      m.applyMatrix4(at);
      m.castShadow = m.receiveShadow = k === near;
      to.add(m);
      return m;
    };
    // the table, its candle and the chair, pulled back as by somebody who meant to sit down again
    const { x, z, turn } = TABLE, y = heightAt(x, z), spot = (a: number, b: number) => new THREE.Vector3(x + Math.cos(turn) * a + Math.sin(turn) * b, 0, z - Math.sin(turn) * a + Math.cos(turn) * b);
    add(near, 'supper', place(x, y, z, turn));
    const c = spot(1.22, 0.30), w = spot(0.06, -0.06);
    add(near, 'chair', place(c.x, heightAt(c.x, c.z), c.z, turn + 1.05));
    this.wick = new THREE.Vector3(w.x, y + 0.92, w.z);
    this.flames = { candle: twin(near.mat), hand: twin(near.mat) };
    add(near, 'flame', place(w.x, y + 0.915, w.z), this.flames.candle).castShadow = false;
    // Maren
    const none = new THREE.Matrix4();
    add(near, 'maren', none, near.mat, this.maren);
    this.lantern.position.set(-0.32, 1.02, 0.42); // her right hand
    add(near, 'lantern', none, near.mat, this.lantern);
    add(near, 'lantern_lit', none, this.flames.hand, this.lantern).castShadow = false;
    this.maren.add(this.lantern);
    this.solid.add(this.maren);

    // the hill: three crags under a grassy back
    const { x: hx, y: hy, z: hz } = HILL;
    for (const [k, dx, dy, dz, ry, s] of [['crag1', 0, -1.6, 0, 1.9, 1.25], ['crag0', 12, -4.5, -17, 0.4, 1.2], ['crag2', 13, -4.2, 17, 1.2, 1.35], ['crag0', -18, -9, 22, 2.2, 1.3], ['crag1', -26, -12, -28, 0.3, 1.1]] as const) add(A.canyon, k, place(hx + dx, hy + dy, hz + dz, ry, s));
    const back = new THREE.PlaneGeometry(112, 82, 140, 102).rotateX(-Math.PI / 2).translate(18, 0, 0), p = back.getAttribute('position'), col = new Float32Array(p.count * 3), a = new THREE.Color('#a8793f'), b = new THREE.Color('#8a5030'), dust = new THREE.Color('#c9a184'), rut = new THREE.Color('#94705f'), q = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), pz = p.getZ(i), n = noise2(px * 0.15 + 9, pz * 0.15 + 4, 3);
      p.setY(i, rise(px, pz));
      // the road up to the gate, worn pale, with two darker ruts and grass creeping in from the sides
      const off = Math.abs(pz - way(px)), road = px < 4 ? 0 : 1 - THREE.MathUtils.smoothstep(off + (n - 0.5) * 1.6, 1.2, 2.1);
      q.copy(a).lerp(b, n).lerp(dust, road).lerp(rut, road * 0.55 * Math.exp(-(((off - 0.75) / 0.3) ** 2))).toArray(col, i * 3);
    }
    back.setAttribute('color', new THREE.BufferAttribute(col, 3));
    back.computeVertexNormals();
    const grass = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), { open: true });
    const top = new THREE.Mesh(back, grass);
    top.position.set(hx, hy, hz);
    this.solid.add(top);
    this.own.push(top);
    for (let i = 0; i < 6; i++) this.lights.push(twin(far.mat)); // four parts of the village, the great lamp, the small lamps on the way up
    for (const [k, dx, dz, ry, part] of HOUSES) {
      const at = place(hx + dx, hy + rise(dx, dz) - 0.25, hz + dz, ry, 0.92);
      add(far, k, at);
      add(far, `${k}_lit`, at, this.lights[part]);
    }
    const mast = place(hx, hy + rise(0, 0) - 0.1, hz, 0.4, 1.35);
    add(far, 'biglamp', mast);
    add(far, 'biglamp_lit', mast, this.lights[4]);
    this.lamp.set(hx, hy + rise(0, 0) + 10, hz);
    for (let i = -3; i <= 3; i++) if (i !== 0) { const dz = i * 5.6, dx = 18.5 - Math.abs(i) * 1.1; add(far, 'wall', place(hx + dx, hy + rise(dx, dz) - 0.7, hz + dz, Math.PI / 2 - i * 0.12, 0.95)); }
    // small lamps and broken walls beside the road
    [[21, 1], [29, -1], [38, 1], [48, -1]].forEach(([dx, side]) => {
      const dz = way(dx) + side * 2.9, at = place(hx + dx, hy + rise(dx, dz) - 0.1, hz + dz, dx, 0.36);
      add(far, 'biglamp', at);
      add(far, 'biglamp_lit', at, this.lights[5]);
    });
    for (const [dx, side, s] of [[23.5, -1, 0.5], [26, 1, 0.42], [33.5, 1, 0.5], [36, -1, 0.4], [43, -1, 0.5]]) { const dz = way(dx) + side * 3.3; add(far, 'wall', place(hx + dx, hy + rise(dx, dz) - 0.35, hz + dz, Math.atan2(way(dx + 1) - way(dx - 1), -2), s)); }
    // autumn trees between the houses
    const r = rng(77);
    const shapes = [tinyTree(3, 6, '#7c3319', '#b9541f', '#dd7c36'), tinyTree(8, 7, '#7a3418', '#c0641f', '#e0913f'), tinyTree(14, 5, '#87501f', '#c98a30', '#ecb654')], spots: THREE.Matrix4[][] = [[], [], []];
    for (let i = 0; i < 900 && spots.flat().length < 70; i++) {
      const dx = (r() - 0.5) * 54, dz = (r() - 0.5) * 58, d = Math.hypot(dx, dz * 0.93);
      if (d > 27 || d < 5 || (dx > 4 && Math.abs(dz) < 6) || (dx > -5 && Math.abs(dz) < 23 && r() < 0.93) || HOUSES.some(([, ox, oz]) => Math.hypot(ox - dx, oz - dz) < 4.4)) continue;
      spots[i % 3].push(place(hx + dx, hy + rise(dx, dz) - 0.2, hz + dz, r() * 6.28, 0.62 + r() * 0.5));
    }
    // bushes break up the edge of the hill and sit along the walls and the road
    for (let i = 0, n = 0; i < 2000 && n < 150; i++) {
      const dx = -6 + r() * 66, dz = (r() - 0.5) * 70, off = Math.abs(dz - way(dx)), d = Math.hypot(dx / 27, dz / 29), rim = d > 0.72 && d < 1.02, side = dx > 19 && off > 3 && off < 13;
      if (off < 2.9 || !(rim || side) || (dx < 19 && Math.abs(dz) < 20)) continue;
      const s = 0.26 + r() * 0.3;
      spots[i % 3].push(place(hx + dx, hy + rise(dx, dz) - s * 1.9, hz + dz, r() * 6.28, [s * 1.35, s, s * 1.35]));
      n++;
    }
    const blades = tuft(), grown: THREE.Matrix4[] = [];
    for (let i = 0; i < 9000 && grown.length < 2600; i++) {
      const dx = 12 + r() * 50, dz = (r() - 0.5) * 66;
      if (Math.abs(dz - way(dx)) < 1.7 + r() * 0.9 || noise2(dx * 0.2 + 3, dz * 0.2 + 8, 9) < 0.36 || rise(dx, dz) < -16) continue;
      const s = 0.7 + r() * 0.8;
      grown.push(place(hx + dx, hy + rise(dx, dz) - 0.08, hz + dz, r() * 6.28, [s, s * (0.8 + r() * 0.5), s]));
    }
    const field = new THREE.InstancedMesh(blades, grass, grown.length);
    grown.forEach((at, n) => field.setMatrixAt(n, at));
    this.solid.add(field);
    this.own.push(field);
    shapes.forEach((g, i) => {
      const m = new THREE.InstancedMesh(g, grass, spots[i].length);
      spots[i].forEach((at, n) => m.setMatrixAt(n, at));
      this.solid.add(m);
      this.own.push(m);
    });

    // the sky behind it, which the game's own camera never sees. Its foot sinks into the mist.
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(165, 165, 110, 48, 1, true, Math.PI * 1.08, Math.PI * 0.84), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { ...this.sky, uNoise: U.uNoise, uTime: U.uTime },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform vec3 uLow, uHigh; uniform float uStars, uTime; uniform sampler2D uNoise;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          float up=clamp((vP.y+20.0)/62.0,0.0,1.0), turn=atan(vP.x,vP.z);
          vec3 c=mix(uLow,uHigh,smoothstep(0.0,0.75,up));
          float b=texture2D(uNoise, vec2(turn*0.9+uTime*0.0008, vP.y*0.018)).b*0.65+texture2D(uNoise, vec2(turn*2.3-uTime*0.0012, vP.y*0.045)).r*0.35;
          c=mix(c, uLow*1.22, smoothstep(0.42,0.78,b)*(1.0-0.65*up)*0.75);
          vec2 g=vec2(turn*90.0, vP.y*0.62), i=floor(g), f=fract(g)-0.5; float n=h(i);
          vec2 o=(vec2(h(i+3.1), h(i+7.7))-0.5)*0.7; float s=smoothstep(0.075,0.0,length((f-o)*vec2(1.0,1.0)))*step(0.86,n)*(0.4+0.6*sin(uTime*(1.0+n*2.0)+n*40.0)*0.5+0.3);
          c+=vec3(0.75,0.85,1.1)*s*uStars*smoothstep(0.12,0.5,up)*(1.0-smoothstep(0.45,0.7,b));
          gl_FragColor=vec4(c,1.0); }`,
    }));
    dome.position.set(-55, 20, 6);
    this.solid.add(dome);
    this.own.push(dome);
    // light in the air around the great lamp and over the roofs, and the mist that closes over the village
    const air = (w: number, h: number, at: THREE.Vector3, make: typeof additive, frag: string) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), make(pipe, 'varying vec2 vQ; void main(){ vQ=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 vQ; uniform float uLamp, uTown;\n${frag}`, this.halo));
      m.position.copy(at); m.rotation.y = Math.PI / 2; m.frustumCulled = false;
      this.glow.add(m);
      this.own.push(m);
    };
    air(46, 46, V.copy(this.lamp).setX(hx + 6), additive, 'void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.50,0.17)*(pow(max(0.0,1.0-r),3.2)*0.55+exp(-r*r*150.0)*2.2)*uLamp*(0.96+0.04*sin(uTime*5.0))*softDepth(6.0),1.0); }');
    air(74, 26, V.set(hx + 12, hy + 5, hz), additive, 'void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.42,0.14)*pow(max(0.0,1.0-r),2.0)*0.16*uTown*softDepth(6.0),1.0); }');
    // the great lamps of three other villages, far down the road
    ([[-34, 1.5, 'x', 0.42], [-46, -1.5, 'y', 0.36], [50, 0.5, 'z', 0.4]] as const).forEach(([dz, up, of, s], i) => {
      add(A.canyon, `crag${i}`, place(hx - 12, hy + 4.6 + up - 1.5 * s, hz + dz, i * 2.1, s));
      air(15, 15, V.set(hx - 8, hy + 6 + up, hz + dz), additive, `uniform vec3 uFar; void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.52,0.19)*(pow(max(0.0,1.0-r),3.0)*0.35+exp(-r*r*900.0)*3.0)*uFar.${of}*(0.92+0.08*sin(uTime*3.0+${i}.0)),1.0); }`);
    });
    // sheets of mist from the hill's foot to over the roofs, before and behind the houses
    [[24, 34, 0.0], [17, 30, 0.37], [2, 26, 0.71]].forEach(([dx, high, seed]) => air(130, high, V.set(hx + dx, hy + 3, hz), painted, /* glsl */ `uniform float uVeil; uniform vec3 uTone; void main(){
      vec2 p=vQ*vec2(65.0, ${(high / 2).toFixed(1)}); float n=texture2D(uNoise, p*vec2(0.011,0.024)+vec2(uTime*0.006+${seed.toFixed(2)}, ${seed.toFixed(2)})).b*0.6+texture2D(uNoise, p*vec2(0.026,0.05)+vec2(-uTime*0.009, ${seed.toFixed(2)})).r*0.4;
      float a=smoothstep(0.25,0.72,n+0.42*uVeil-0.24-max(0.0,vQ.y)*0.55)*smoothstep(1.0,0.35,vQ.y)*smoothstep(1.0,0.72,abs(vQ.x))*smoothstep(-1.0,-0.6,vQ.y);
      a*=uVeil*0.72*softDepth(3.0); gl_FragColor=vec4(uTone*a, a); }`));
  }

  /** The great lamps of three other villages on the horizon, 0 to 1 each. */
  horizon(a: number, b: number, c: number) { this.halo.uFar.value.set(a, b, c); }

  /** The mist over the village: how thick, and its colour. */
  shroud(k: number, tone: THREE.Color) { this.halo.uVeil.value = k; this.halo.uTone.value.copy(tone); }

  /** `parts` are the four quarters of the village, `lamp` its great lamp and `road` the small ones on the way up, 0 to 1; `candle` and `hand` the flames near by. */
  light(parts: number[], lamp: number, road: number, candle: number, hand: number) {
    parts.forEach((k, i) => { this.lights[i].emissiveIntensity = 5 * k; });
    this.lights[4].emissiveIntensity = 7 * lamp;
    this.lights[5].emissiveIntensity = 6 * road;
    this.halo.uLamp.value = lamp; this.halo.uTown.value = parts.reduce((s, k) => s + k, 0) / parts.length;
    this.flames.candle.emissiveIntensity = 5 * candle; this.flames.hand.emissiveIntensity = 4 * hand;
  }

  /** The sky behind the village: colour at its foot and high up, and how clearly stars show. */
  behind(low: THREE.Color, high: THREE.Color, stars: number) { this.sky.uLow.value.copy(low); this.sky.uHigh.value.copy(high); this.sky.uStars.value = stars; }

  /** Stands Maren somewhere. `stride` counts her steps, `pace` says how much she is walking, `bow` how far she leans down. */
  stand(x: number, z: number, heading: number, stride: number, pace: number, bow: number) {
    const s = Math.sin(stride * Math.PI);
    this.maren.position.set(x, heightAt(x, z) + 0.035 * Math.abs(s) * pace, z);
    this.maren.rotation.set(0.05 * pace + 0.42 * bow, heading + 0.05 * s * pace, 0.035 * s * pace, 'YXZ');
    this.lantern.rotation.set(-this.maren.rotation.x + 0.16 * Math.sin(stride * Math.PI + 0.7) * pace, 0, -this.maren.rotation.z + 0.05 * Math.sin(stride * 2.2));
    this.maren.updateMatrixWorld(true);
    this.carried.set(0, -0.22, 0).applyMatrix4(this.lantern.matrixWorld);
  }

  dispose() {
    this.solid.removeFromParent(); this.glow.removeFromParent();
    drop(...this.own);
    for (const m of [...this.lights, this.flames.candle, this.flames.hand]) m.dispose();
  }
}

/** Where the road to the gate runs: z for each x, both from the great lamp. */
function way(x: number) { return Math.sin((x - 18) * 0.125) * 7 * THREE.MathUtils.smoothstep(x, 18, 36); }

/** Height of the hill's back over its middle, falling away towards the rim, with a long spur in front that carries the road down. */
function rise(x: number, z: number) {
  const d = Math.hypot(x / 27, z / 29), rough = noise2(x * 0.12 + 40, z * 0.12 + 11, 5) - 0.5, off = Math.max(0, Math.abs(z - way(x)) - 4);
  const hill = 4.2 * (1 - d * d) + rough * 1.3 - 9 * Math.max(0, d - 0.86);
  const spur = 2.4 - 0.27 * (x - 18) - 0.03 * off * off + rough * 2.2 * Math.min(1, off / 5);
  return x < 8 ? hill : hill + (Math.max(hill, spur) - hill) * THREE.MathUtils.smoothstep(x, 8, 18);
}

/** A few blades of grass, half a metre high, that only have to hold up from far away. */
function tuft(): THREE.BufferGeometry {
  const r = rng(31), p: number[] = [], n: number[] = [], c: number[] = [], root = new THREE.Color('#7c4a26'), tip = new THREE.Color('#e0a04e');
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, x = Math.cos(a) * 0.3 * r(), z = Math.sin(a) * 0.3 * r(), w = 0.055, h = 0.45 + r() * 0.4, lean = 0.25;
    p.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
    for (const k of [root, root, tip]) { n.push(0, 1, 0); c.push(k.r, k.g, k.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
