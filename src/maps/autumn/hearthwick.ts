import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { villageLit } from '../../quests/villages';
import { patch } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { tinyTree } from '../../world/canyon';
import { additive } from '../../world/fx';
import { place } from '../../world/scatter';
import { HEARTHWICK } from '../soon';

/**
 * Hearthwick as it is seen from the cliffs: its great lamp over a few rope homes, small and a step darker than the mist. The one far thing that is a place.
 * It stands where the land opens, always up the picture, where the way leads. No two of these are ever in one view, so they are the same village seen again.
 * What stands near it in the drop is kept low and plain in plan.ts, or the eye would not find it.
 */
const SEEN = [
  { x: 19.6, y: -27.2, z: -23, turn: 0.2, s: 0.72, lean: 0 }, // from the clearing and the orchard's end
  { x: -62, y: -32.2, z: -58, turn: 0.1, s: 0.8, lean: 0.13 }, // from the north bridge and the rim above the Gatewarden's yard
];
/** Height of the flame over the lamp's foot. */
const FLAME = 11.9;

type P = [number, number];
const tinted = (g: THREE.BufferGeometry, paint: (x: number, y: number, z: number) => THREE.Color) => {
  const flat = g.index ? g.toNonIndexed() : g, at = flat.getAttribute('position'), c: number[] = [];
  for (let i = 0; i < at.count; i++) paint(at.getX(i), at.getY(i), at.getZ(i)).toArray(c, i * 3);
  flat.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  flat.deleteAttribute('uv'); flat.computeVertexNormals();
  return flat;
};
const lathe = (pts: P[], sides: number, color: string, from = 0, turn = Math.PI * 2) => { const c = new THREE.Color(color); return tinted(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), sides, from, turn), () => c); };

/** A hood of a home: ropes arched one behind the other like the ribs of a shell, a pale plaited lip, and dark inside. `open`: which way it is open, in radians from the viewer to the right. */
function hood(x: number, z: number, r: number, h: number, open: number) {
  const ROPES = 5, SIDES = 8, dark = new THREE.Color('#55433f'), pale = new THREE.Color('#8a6f58'), lip = new THREE.Color('#c4a67a'), inside = new THREE.Color('#15101c');
  /** `t`: 0 on the ground behind, 1 at the lip, which leans out over the way in. `k`: from one foot over the top to the other. */
  const at = (t: number, k: number, grow = 1) => {
    const over = (k / SIDES) * Math.PI, back = Math.PI * (1 - t) + 1.25 * t, up = Math.sin(over) * grow;
    return [Math.cos(over) * r * grow * (0.72 + 0.28 * t), up * h * Math.sin(back), up * r * 1.15 * Math.cos(back)];
  };
  const p: number[] = [], c: number[] = [], add = (q: number[][], col: THREE.Color) => { for (const j of [0, 1, 2, 0, 2, 3]) { p.push(...q[j]); col.toArray(c, c.length); } };
  for (let k = 0; k < SIDES; k++) {
    for (let i = 0; i < ROPES; i++) add([at(i / ROPES, k), at((i + 1) / ROPES, k), at((i + 1) / ROPES, k + 1), at(i / ROPES, k + 1)], i % 2 ? dark : pale);
    add([at(1, k, 1.08), at(1.04, k, 0.86), at(1.04, k + 1, 0.86), at(1, k + 1, 1.08)], lip);
    if (k % 2 === 0) add([[0, 0, 0], at(0.93, k), at(0.93, k + 1), at(0.93, k + 2)], inside);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  return g.rotateY(open).translate(x, 0, z);
}

/** The meadow they stand on, laid over the top of the crag. */
function ground() {
  const grass = new THREE.Color('#5f4b45'), soil = new THREE.Color('#4c3f48');
  const g = new THREE.LatheGeometry([[3.5, -9], [6.2, -4.2], [7.9, -1.3], [7.3, -0.25], [4.6, 0.05], [0, 0.1]].map(([a, b]) => new THREE.Vector2(a, b)), 12), at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const a = Math.atan2(at.getX(i), at.getZ(i)), k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5) * (at.getY(i) < 0 ? 1 : 0.4); at.setXYZ(i, at.getX(i) * k, at.getY(i) * (at.getY(i) < -1 ? 1 + 0.25 * Math.sin(a * 4) : 1), at.getZ(i) * k); }
  return tinted(g, (_x, y) => (y > -0.4 ? grass : soil));
}

/** `lean`: how far the lamp is tilted to the right, against the picture, which draws tall things near its left edge falling outwards. */
function village(lean: number) {
  const POST = '#33293a', STONE = '#8d7f86', ROOF = '#2b4650', lamp = [
    // the lamp: stepped white foot, a slim post, a lantern that widens upward, a pointed roof with a knob
    lathe([[2.1, 0], [2.1, 0.45], [1.45, 0.5], [1.4, 0.95], [0.7, 1.05]], 10, STONE),
    lathe([[0.45, 1], [0.36, 9.6], [1.0, 10.1], [1.1, 10.4], [0.05, 10.4]], 6, POST),
    lathe([[0.8, 10.4], [1.35, 13.4]], 6, '#4a3b46'), // its glass, blind without a flame
    lathe([[2.15, 13.3], [1.75, 13.9], [0.45, 15.9], [0.26, 16], [0.4, 16.5], [0.02, 17]], 6, ROOF), lathe([[0.02, 13.35], [2.15, 13.3]], 6, POST),
    ...Array.from({ length: 6 }, (_, k) => tinted(new THREE.BoxGeometry(0.26, 3.1, 0.26).rotateZ(-0.18).translate(1.2, 11.9, 0).rotateY((k / 6) * Math.PI * 2 + Math.PI / 6), () => new THREE.Color(POST))),
  ];
  for (const g of lamp) g.rotateZ(-lean);
  return mergeGeometries([
    ...lamp, ground().scale(1.12, 1, 1).translate(1.3, 0, -0.5),
    // one home at the edge, its two unequal hands of rope against the mist, and one maple low on the other side. Anything as high as the home over there made two ears, and two mouths in a row were eyes
    hood(3.5, -4.6, 2.4, 5.3, 1.15), hood(7.3, -3.2, 2.1, 3.5, -1.5),
    tinyTree(5, 7, '#5e2a1c', '#9c4a22', '#c4703a').scale(1.05, 1.0, 1.05).translate(-6.2, -0.4, 3.4),
  ])!;
}

export function buildFarHearthwick(): THREE.Group {
  const root = new THREE.Group();
  if (!HEARTHWICK) return root;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { open: true });
  for (const v of SEEN) { const m = new THREE.Mesh(village(v.lean), mat); m.applyMatrix4(place(v.x, v.y, v.z, v.turn, v.s)); root.add(m); }
  return root;
}

/** Every few seconds a thin gleam runs over the lamp's glass, as if something in there still remembered. Once it is lit it burns steadily, even from here. */
export function farGleam(pipe: Pipeline): THREE.Object3D[] {
  if (!HEARTHWICK) return [];
  const lit = { value: 0 };
  return SEEN.map((v) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(pipe, /* glsl */ `varying vec2 vUv; uniform float uSize; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xyz+=normalize(-v.xyz)*2.5; v.xy+=position.xy*uSize; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vUv; uniform float uLit; void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p), t=fract(uTime/7.0)*7.0;
        float run=exp(-pow((p.x*0.9+p.y*0.5-(t-0.9)*0.55)*9.0,2.0))*exp(-pow(p.x*3.2,2.0)-pow(p.y*2.4,2.0))*smoothstep(0.0,0.4,t)*smoothstep(1.9,1.2,t), ember=exp(-r*r*16.0)*(0.5+0.5*sin(uTime*0.9))*0.12;
        gl_FragColor=vec4(mix(vec3(1.0,0.62,0.26),vec3(1.0,0.50,0.13),uLit)*(mix(run*1.5+ember, exp(-r*r*14.0)*2.2+pow(max(0.,1.-r),2.5)*0.7, uLit))*softDepth(0.6),1.0); }`, { uLit: lit, uSize: { value: 7 * v.s } }));
    o.position.set(v.x + Math.sin(v.lean) * FLAME * v.s, v.y + Math.cos(v.lean) * FLAME * v.s, v.z);
    o.onBeforeRender = () => { lit.value = villageLit('hearthwick') ? 1 : 0; }; // asked anew, because the first land is built before the save is read
    return o;
  });
}
