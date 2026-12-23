import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { Dresser } from '../../world/dress';
import { block, fbm2, heightAt, noise2 } from '../../world/layout';
import { place } from '../../world/scatter';
import { SHIP } from './plan';

/** Sailcloth panel over f(u, v): sewn strips, faded stripes, patches and a torn hem. `free` says how much each point moves in the wind. */
function cloth(f: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, free: (u: number, v: number) => number): THREE.BufferGeometry {
  const p: number[] = [], q: number[] = [], idx: number[] = [];
  const w = f(0, 0.5).distanceTo(f(1, 0.5)), h = f(0.5, 0).distanceTo(f(0.5, 1));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    p.push(...f(u, v).toArray());
    q.push(u * w, v * h, w, h, free(u, v));
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const buf = new THREE.InterleavedBuffer(new Float32Array(q), 5);
  g.setAttribute('aCloth', new THREE.InterleavedBufferAttribute(buf, 4, 0));
  g.setAttribute('aFree', new THREE.InterleavedBufferAttribute(buf, 1, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function clothMaterial(torn: number, stripe: string) {
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true }), {
    translucent: 0.42, rim: 0.2,
    vertexHead: 'attribute vec4 aCloth; attribute float aFree; varying vec4 vCloth;',
    vertexBody: /* glsl */ `vCloth = aCloth;
      float gust = 0.5 + 0.5*sin(uTime*0.7 + aCloth.x*0.2);
      transformed += objectNormal*aFree*(0.10*sin(uTime*2.3 + aCloth.x*1.1 + aCloth.y*0.8) + 0.05*sin(uTime*5.7 + aCloth.y*2.6 + aCloth.x*1.9))*(0.5 + gust);`,
    fragHead: 'varying vec4 vCloth;',
    color: /* glsl */ `{
      vec2 p = vCloth.xy; vec3 n = texture2D(uNoise, p*0.13).rgb, m = texture2D(uNoise, p*0.55 + 0.3).rgb, weave = texture2D(uNoise, p*vec2(2.6, 9.0)).rgb;
      float side = min(p.x, vCloth.z-p.x), hem = min(p.y + 0.35, vCloth.w-p.y), e = min(side, hem);
      float hole = smoothstep(0.60, 0.70, n.g*0.62 + m.r*0.38);
      float keep = e - ${torn.toFixed(2)}*(smoothstep(0.30, 0.80, n.r)*0.8 + (m.g-0.5)*0.5 + 0.10*sin(p.x*9.0)*m.b) - hole*${torn.toFixed(2)}*3.0;
      diffuseColor.a = clamp(keep/max(fwidth(keep), 1e-4) + 0.5, 0.0, 1.0);
      float strip = p.x/0.92, seam = abs(fract(strip)-0.5), k = floor(strip);
      vec3 c = mix(vec3(0.70, 0.55, 0.38), vec3(0.93, 0.81, 0.60), smoothstep(0.25, 0.75, n.b*0.5 + m.g*0.5));
      c = mix(c, ${stripe}*(0.7 + 0.6*m.g), step(mod(k, 3.0), 0.5)*0.86*smoothstep(0.20, 0.45, m.r + 0.16));
      c *= 0.86 + 0.26*weave.g;
      c *= 1.0 - 0.42*smoothstep(0.455, 0.49, seam); // overlapped seams
      vec2 cell = p/1.7, id = floor(cell), f = fract(cell);
      float pick = fract(sin(dot(id, vec2(12.99, 78.23)))*43758.5);
      vec2 b = abs(f - 0.5 - (pick-0.5)*0.3); float patchy = step(0.80, pick)*step(b.x, 0.24)*step(b.y, 0.19);
      c = mix(c, vec3(0.66, 0.36, 0.22)*(0.8 + 0.4*weave.r), patchy*0.85);
      c = mix(c, c*vec3(0.62, 0.50, 0.46), smoothstep(0.35, 0.0, keep)*0.7); // weathered edges
      diffuseColor.rgb = c;
    }`,
  });
  return m;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Curve through three points. */
const bow = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => { const q = new THREE.QuadraticBezierCurve3(a, b.clone().multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(c, -0.5), c); return (t: number) => q.getPoint(t); };
const TEAL = 'vec3(0.10, 0.36, 0.37)', RUST = 'vec3(0.62, 0.21, 0.13)';

/** Where the broken mast lies. */
const SPAR = { x: -5.6, z: -7.4 };

/** The wreck, its sails, and the camp people made in its lee. */
export function buildShip(A: Assets): THREE.Group {
  const D = new Dresser(A, 501), K = A.own.skyship, root = new THREE.Group(), { r } = D;
  const base = place(SHIP.x, 0, SHIP.z, SHIP.ry);
  // each half settled its own way: the bow rides up on a dune and leans toward the road, the stern sank and rolled
  const on = (dx: number, dy: number, dz: number, yaw: number, roll: number, pitch: number) => base.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, yaw, pitch, 'YZX')));
  const fore = on(0.8, 0.45, 0.3, 0.02, 0.17, 0.075), aft = on(-1.4, -0.4, -0.5, 0.10, 0.10, 0.05), mid = on(-0.2, -0.7, -0.2, 0.05, 0.10, 0.02);
  D.put(K, 'hull_fore', fore); D.put(K, 'hull_aft', aft); D.put(K, 'ribs', mid);
  // walls of the hull; the break between x -5.4 and -2.2 stays open
  for (let x = -12; x <= 12.5; x += 0.8) {
    if (x > -5.3 && x < -1.6) continue;
    const half = x > 6 ? 3.7 * (1 - ((x - 6) / 7.2) ** 2) : x < -9 ? 3.1 : 3.7;
    for (let q = -half; q <= half + 0.01; q += Math.max(0.6, half / 2)) { const p = V(x, 0, q).applyMatrix4(base); block(p.x, p.z, 0.75); }
  }
  for (const [x, z] of [[-4.6, 3.6], [-4.6, -3.8], [-2.7, 3.7], [-2.7, -3.8]]) { const p = V(x, 0, z).applyMatrix4(base); block(p.x, p.z, 0.3); }

  // --- standing mast with its sail, in the bow half's own space
  const step = V(5.25, 2.45, 0), mast = fore.clone().multiply(new THREE.Matrix4().makeTranslation(step)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.02, 0.25, 0.06)));
  D.put(K, 'mast', mast);
  const yard = bow(V(-4.6, 6.95, -0.05), V(0.1, 9.15, -0.32), V(3.5, 11.0, -0.15)), boom = bow(V(-4.3, 1.45, -0.05), V(-1.5, 1.62, -0.2), V(0.8, 1.9, -0.25));
  const canvas = clothMaterial(0.42, TEAL), awning = clothMaterial(0.10, RUST);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, at?: THREE.Matrix4) => { if (at) g.applyMatrix4(at); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  add(cloth((u, v) => yard(u).lerp(boom(u), v).add(V(-Math.sin(v * 3.14) * 0.5, 0, 1.5 * Math.sin(v * 3.0) * Math.sin(0.35 + u * 2.6) + 0.12 * Math.sin(u * 17) * v)), 26, 22, (_u, v) => Math.sin(v * 3.0)), canvas, mast);
  // staysail from the bowsprit back to the mast: a tall torn triangle
  const tip = V(14.6, 6.4, 0).applyMatrix4(fore), top = V(0.15, 10.4, 0).applyMatrix4(mast), foot = V(1.4, 2.6, 0.4).applyMatrix4(mast);
  add(cloth((u, v) => { const a = tip.clone().lerp(top, v), b = tip.clone().lerp(foot, 0.12 + v * 0.88).lerp(foot.clone().lerp(top, v), v); return a.lerp(b, u * (0.25 + 0.75 * Math.sin(v * 3.0))).add(V(0, -0.2, 0.9 * Math.sin(u * 3) * Math.sin(v * 3))); }, 12, 20, (u, v) => Math.sin(u * 3) * Math.sin(v * 3)), canvas);

  // --- the other mast came down across the sand east of the ship, sail and all
  const lie = place(SPAR.x, heightAt(SPAR.x, SPAR.z) + 0.12, SPAR.z, 0.85, 1, 0, 0.04);
  D.put(K, 'spar', lie);
  for (let t = -4.2; t < 4.6; t += 0.9) { const p = V(t, 0, 0).applyMatrix4(lie); block(p.x, p.z, 0.35); }
  add(cloth((u, v) => {
    const l = (u - 0.5) * 6, k = (v - 0.36) * 3.8, x = SPAR.x + l * 0.66 + k * 0.75, z = SPAR.z - l * 0.75 + k * 0.66, s = V(x, 0, z).applyMatrix4(lie.clone().invert());
    const over = Math.exp(-((s.z / 0.55) ** 2)) * 0.62, fold = Math.max(0, fbm2(x * 0.9 + z * 0.5, z * 1.5, 88) - 0.42) * 0.9;
    return V(x, heightAt(x, z) + 0.05 + over + fold, z);
  }, 34, 24, () => 0.05), canvas);

  // --- lifting fans: one still on its pylon, one buried on its edge by the road
  const arm = V(2.5, 3.2, 6.6).applyMatrix4(fore);
  D.put(K, 'engine', new THREE.Matrix4().compose(arm, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0.2, 0.12)), V(0.95, 0.95, 0.95)));
  D.put(K, 'engine', place(-30.4, heightAt(-30.4, 9.8) + 0.75, 9.8, 0.5, 1.12, 1.05, 0.2)); block(-31.2, 9.8, 1.2); block(-29.6, 9.6, 1.2);
  block(arm.x, arm.z, 0.9);

  // --- camp: an awning roped to the hull, with what could be saved stacked under it
  const poles: [number, number][] = [[-14.2, -1.0], [-10.6, -2.0]];
  for (const [x, z] of poles) { D.put(K, 'pole', place(x, heightAt(x, z), z, 0, 1, 0.05)); block(x, z, 0.2); }
  const c0 = V(-14.6, 4.2, -5.4), c1 = V(-10.4, 4.7, -6.4), c2 = V(-14.25, heightAt(-14.2, -1) + 2.55, -0.8), c3 = V(-10.55, heightAt(-10.6, -2) + 2.55, -1.8);
  add(cloth((u, v) => c0.clone().lerp(c1, u).lerp(c2.clone().lerp(c3, u), v).add(V(0, -0.55 * Math.sin(v * 3.14) * (0.6 + 0.4 * Math.sin(u * 3.14)) - 0.22 * Math.sin(u * 3.14) * v, (noise2(u * 5, 1, 9) - 0.5) * 0.3 * v)), 18, 14, (u, v) => 0.35 * Math.sin(v * 3.1) + 0.3 * v * Math.sin(u * 3.1)), awning);
  const goods = (n: string, x: number, z: number, ry: number, s = 1, up = 0, rad = 0.5) => { D.put(K, n, place(x, heightAt(x, z) + up - 0.04, z, ry, s)); if (rad) block(x, z, rad); };
  goods('crate', -14.4, -4.9, 0.2, 1.1, 0, 0.75); goods('crate', -13.1, -5.2, -0.15, 1.0, 0, 0.7); goods('crate', -13.8, -5.0, 0.6, 0.8, 1.05, 0); goods('barrel', -11.7, -5.0, 0, 1.1); goods('barrel', -10.9, -4.7, 1, 1.05); goods('barrel', -11.1, -3.8, 2, 1.0);
  goods('crate_open', -14.8, -3.0, 0.5, 0.95, 0, 0.7); goods('bedroll', -12.7, -3.1, 0.3, 1.1); goods('bedroll', -12.3, -2.4, 0.1, 1.0, 0, 0.4); goods('jar0', -10.1, -2.9, 0.3, 1.1, 0, 0.35); goods('jar1', -9.6, -2.4, 1.3, 1.1, 0, 0.3); goods('jar0', -9.4, -3.3, 2.4, 0.95, 0, 0.35);
  goods('coil', -20.3, -2.2, 0.8, 1.1);
  // round the camp circle and along the wreck
  goods('jar0', -29.2, 1.0, 1, 1.15, 0, 0.35); goods('jar1', -28.6, 0.5, 2, 1.1, 0, 0.3); goods('crate', -29.0, -0.8, 0.7, 1.05, 0, 0.75); goods('barrel_down', -20.0, 9.6, 0.7, 1.1); goods('barrel', -28.3, 9.4, 0.2, 1.1); goods('crate_open', -18.4, 9.0, 2.6, 1.0, 0, 0.7);
  goods('planks', -26.8, -5.4, 0.3, 1.1, 0, 0); goods('planks', -20.6, -4.2, 1.6, 0.9, 0, 0); goods('planks', -22.6, -14.6, 0.9, 1.2, 0, 0); goods('planks', -8.4, -3.2, 2.2, 1.0, 0, 0); goods('barrel_down', -27.0, -15.4, 2, 1.1); goods('crate', -21.4, -15.4, 0.4, 1.0, -0.15, 0.7);
  goods('anchor', -10.6, 1.8, 2.6, 1.05, -0.2, 0.7); goods('jar1', -37.0, 9.4, 0.2, 1.1, 0, 0.3); goods('jar0', -37.6, 9.9, 1.2, 1.0, 0, 0.35); goods('coil', -16.6, 0.4, 2.2, 1.0); goods('barrel_down', -51.6, 6.6, 0.4, 1.0); goods('crate', -13.6, -19.0 + 2.2, 0.8, 1.0, -0.2, 0.7);
  for (let i = 0; i < 9; i++) goods('planks', -26 + r() * 18, -3.6 + r() * 1.4, r() * 6.28, 0.45 + r() * 0.3, -0.08, 0);
  root.add(D.build());
  return root;
}
