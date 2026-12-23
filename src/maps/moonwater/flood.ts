import * as THREE from 'three';
import { onSetting } from '../../game/settings';
import { DRAFT } from '../../render/draft';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { HOSTILE } from '../../world/telegraph';
import { LAYER } from './mirror';
import { at, COURT, MILLSTONE, MILLSTONES } from './plan';
import { HEAD, NIGHT, premultiplied } from './water';

/** The water the Thirsty Heron pours over its court and drinks up again. Whoever sets it sees it at once; 0 is a dry court. */
export const flood = {
  /** Metres it stands above the court. */
  level: { value: 0 },
  /** 0 to 1: how near the water is to being struck. It fills with the hostile colour from `heart` outward, and dry stones get an outline. */
  charge: { value: 0 },
  /** 1 as the blow runs through the water, fading. */
  struck: { value: 0 },
  heart: { value: new THREE.Vector3() },
};
const [CX, CZ] = at(COURT.u, COURT.v);
/** The flood heaps up in the court and thins out at this distance from its middle. */
const EDGE = COURT.r + 1.0;
const smooth = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Height of its surface at a point, far below the ground where it does not reach. */
export const floodAt = (x: number, z: number) => { const r = Math.hypot(x - CX, z - CZ), k = 1 - smooth(EDGE - 1.6, EDGE, r); return r < EDGE ? flood.level.value * k - 0.25 * (1 - k) : -9; };
/** The millstones as they lie in the world. */
export const STONES = MILLSTONES.map(({ u, v, h }) => { const [x, z] = at(u, v); return { x, z, h, r: MILLSTONE }; });
/** The stone under a point that still stands clear of the water, or nothing. */
export const dryStone = (x: number, z: number, slack = 0) => STONES.find((s) => s.h > flood.level.value + 0.04 && Math.hypot(x - s.x, z - s.z) < s.r + slack);

const RINGS = 14, SIDES = 56;
function disc() {
  const pos: number[] = [CX, 0, CZ], idx: number[] = [];
  for (let i = 1; i <= RINGS; i++) for (let k = 0; k < SIDES; k++) { const a = (k / SIDES) * Math.PI * 2, r = (i / RINGS) * EDGE; pos.push(CX + Math.cos(a) * r, 0, CZ + Math.sin(a) * r); }
  const id = (i: number, k: number) => (i ? 1 + (i - 1) * SIDES + (k % SIDES) : 0);
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < SIDES; k++) { if (i) idx.push(id(i, k), id(i, k + 1), id(i + 1, k)); idx.push(id(i + 1, k), id(i, k + 1), id(i + 1, k + 1)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
const plain = disc();
/** Its place in the mirror (mirror.ts), where it shows the hero and the heron. */
export const floodLevel = { surface: plain.toNonIndexed(), y: () => Math.max(0.01, flood.level.value), here: () => flood.level.value > 0.03 };

/** Lets a moving thing show in the pools of the middle terrace and in the flood. Things that stand straight in the scene are found by themselves; this is for those moved by bones. */
export const reflectIn = (o: THREE.Object3D) => { o.layers.enable(LAYER); o.layers.enable(LAYER + 3); };

/** The surface itself. Same water as in the pools, with the warning painted into it. */
export function buildFlood(pipe: Pipeline, mirror: THREE.Texture): THREE.Mesh {
  flood.level.value = flood.charge.value = flood.struck.value = 0;
  const uMarks = { value: 0 };
  onSetting('marks', (on) => { uMarks.value = +on; });
  const m = new THREE.ShaderMaterial({
    ...premultiplied,
    defines: { STONES: STONES.length },
    uniforms: {
      ...pipe.soft, uMarks, uTime: U.uTime, uNoise: U.uNoise, uHero: U.uHero, uDrafts: U.uDrafts, uGroundMap: U.uGroundMap, uGroundRect: U.uGroundRect, uGlowMap: U.uGlowMap, uSunMap: U.uSunMap, uSunRect: U.uSunRect, tMirror: { value: mirror },
      uLevel: flood.level, uCharge: flood.charge, uStruck: flood.struck, uHeart: flood.heart, uHostile: { value: HOSTILE }, uStone: { value: STONES.map((s) => new THREE.Vector4(s.x, s.z, s.r, s.h)) },
    },
    vertexShader: /* glsl */ `uniform float uLevel; varying vec3 vP; void main(){ vP = position; vec2 o = vP.xz - vec2(${CX.toFixed(3)}, ${CZ.toFixed(3)}); float a = atan(o.y, o.x), r = length(o) + 0.34*sin(a*3.0 + 1.0) + 0.22*sin(a*7.0 + 2.3) + 0.12*sin(a*13.0), k = 1.0 - smoothstep(${(EDGE - 1.6).toFixed(2)}, ${EDGE.toFixed(2)}, r); vP.y = uLevel*k - 0.25*(1.0 - k); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.0); }`,
    fragmentShader: HEAD + NIGHT + /* glsl */ `
      varying vec3 vP; uniform sampler2D tMirror, uGroundMap, uGlowMap, uSunMap; uniform vec4 uGroundRect, uSunRect, uStone[STONES]; uniform vec3 uHero, uHeart, uHostile; uniform float uLevel, uCharge, uStruck, uMarks;
      ${DRAFT.water}
      void main(){
        vec2 suv = gl_FragCoord.xy/uRes; float mz = viewZ(gl_FragCoord.z), sz = viewZ(texture2D(tDepth, suv).r);
        if (sz < mz - 0.004) discard;
        float bed = texture2D(uGroundMap, (vP.xz - uGroundRect.xy)*uGroundRect.zw).a*4.0 - 2.0, deep = min(vP.y - bed, (sz - mz)*1.5 + 0.02);
        if (deep < 0.0) discard;
        vec3 ray = vP - cameraPosition; float dist = length(ray); ray /= dist;
        vec2 t = vec2(uTime, -uTime);
        vec2 n = (texture2D(uNoise, vP.xz*0.060 + t*0.012).rg - 0.5)*0.6 + (texture2D(uNoise, vP.zx*0.23 - t.yx*0.024).gr - 0.5)*0.45;
        n *= 0.10; float foam = 0.0;
        vec2 fromHeart = vP.xz - uHeart.xz; float fr = length(fromHeart);
        n += rings(fromHeart, 5.0, 9.0)*(0.05*exp(-fr*0.5) + 0.12*uCharge*exp(-fr*0.16) + 0.25*uStruck);
        vec2 hd = vP.xz - uHero.xz; float hr = length(hd);
        if (uHero.y < vP.y + 0.05 && hr < 4.0) { n += rings(hd, 10.0, 8.0)*0.13*exp(-hr*1.25); foam += 0.5*smoothstep(0.06, 0.0, abs(hr - 0.36 - 0.03*sin(uTime*7.0))); }
        vec3 ring=ringed(vP.xz); n+=ring.xy*0.30; foam+=ring.z*0.55;
        vec3 N = normalize(vec3(n.x, 1.0, n.y));
        float under = max(0.0, sz - mz);
        vec2 bent = suv + n*0.5*min(under, 0.6)/dist*22.0; float bz = viewZ(texture2D(tDepth, bent).r);
        if (bz < mz - 0.004) { bent = suv; bz = sz; }
        vec3 seen = texture2D(tWorld, bent).rgb; under = min(bz - mz, 1.6);
        vec2 suv2 = (vP.xz - uSunRect.xy)*uSunRect.zw;
        vec3 pool = texture2D(uGlowMap, suv2).rgb; float moonlit = smoothstep(0.1, 0.8, texture2D(uSunMap, suv2).r);
        float web = 1.0 - abs(texture2D(uNoise, vP.xz*0.23 + n*0.8 + t*0.016).r - texture2D(uNoise, vP.xz*0.23 + 0.4 - n*0.8 - t*0.013).g)*5.0;
        seen *= 1.0 + max(web, 0.0)*1.3*moonlit*smoothstep(0.0, 0.15, deep);
        vec3 col = mix(vec3(0.014, 0.062, 0.086)*(0.5 + 0.9*moonlit), seen, exp(-under*vec3(2.6, 1.3, 1.0)));
        vec3 R = reflect(ray, N); R.y = abs(R.y);
        vec3 sky = night(R);
        vec2 push = vec2(-n.x*0.9, n.y*1.9)*14.0/dist, q = vec2(1.0 - suv.x, suv.y);
        vec4 held = texture2D(tMirror, q + push)*0.6 + texture2D(tMirror, q + push*1.7)*0.4;
        sky = sky*(1.0 - held.a) + min(held.rgb*1.8, vec3(6.0))*vec3(0.92, 0.98, 1.0);
        vec2 fine = (texture2D(uNoise, vP.xz*1.9 + t*0.07).rg + texture2D(uNoise, vP.zx*2.7 - t.yx*0.09).gr - 1.0)*0.9 + n*2.0;
        float spark = pow(max(0.0, dot(reflect(ray, normalize(vec3(fine.x, 1.0, fine.y))), vec3(-0.180, 0.680, -0.711))), 220.0);
        sky += vec3(0.9, 1.15, 1.35)*smoothstep(0.55, 0.95, spark)*exp(-pow(abs(dot(ray.xz, vec2(0.711, -0.180)))*9.0, 2.0))*(1.0 - 0.8*held.a);
        float F = (0.46 + 0.54*pow(1.0 - max(0.0, dot(-ray, N)), 3.0))*(smoothstep(0.0, 0.10, deep)*0.75 + 0.25);
        col = mix(col, sky, F);
        float lip = smoothstep(0.05, 0.0, abs(deep - 0.03 - 0.014*sin(uTime*1.3 + texture2D(uNoise, vP.xz*0.3).r*12.0)));
        foam = clamp(foam, 0.0, 1.0) + lip*0.2;
        col += vec3(0.30, 0.46, 0.55)*foam*(0.35 + 0.65*moonlit + pool*0.5);
        // --- the warning: the hostile colour runs out from the heron's foot, and a bright line leaves the dry stones free
        float stone = 9.0;
        for (int i = 0; i < STONES; i++) if (uStone[i].w > uLevel + 0.04) stone = min(stone, distance(vP.xz, uStone[i].xy) - uStone[i].z);
        float far = ${(COURT.r * 2).toFixed(1)}, front = uCharge*far, inside = smoothstep(front + 0.05, front - 0.05, fr)*step(0.001, uCharge), lipw = exp(-abs(front - fr)*4.0)*step(0.001, uCharge);
        float grain = texture2D(uNoise, vP.xz*0.21 + n).r*0.6 + texture2D(uNoise, vP.xz*0.63 - n).g*0.4;
        float vein = pow(1.0 - abs(texture2D(uNoise, vP.xz*0.11 + n*1.5 + uTime*0.02).r - 0.5)*2.0, 9.0) + pow(1.0 - abs(texture2D(uNoise, vP.zx*0.19 - n - uTime*0.03).g - 0.5)*2.0, 11.0);
        float urge = smoothstep(0.75, 1.0, uCharge), on = smoothstep(0.0, 0.06, uCharge), line = on*smoothstep(0.14, 0.05, abs(stone - 0.10));
        vec3 hot = uHostile*(on*0.10 + inside*(0.10 + 0.16*grain + vein*1.1)*(1.0 + urge*1.1) + lipw*1.3 + line*2.6) + vec3(1.0, 0.75, 0.82)*(uStruck*(0.08 + vein*1.5) + line*urge*0.5) + uHostile*uStruck*0.4;
        col = col*(1.0 - 0.3*inside) + hot;
        float stripe = smoothstep(0.42, 0.50, abs(fract((vP.x + vP.z)*0.9) - 0.5)*2.0)*smoothstep(0.98, 0.90, abs(fract((vP.x + vP.z)*0.9) - 0.5)*2.0);
        col = mix(col, vec3(1.1), uMarks*on*max(line, 0.5*stripe*(0.35 + 0.65*inside)));
        float a = smoothstep(0.0, 0.035, deep);
        gl_FragColor = vec4(col*a, a);
      }`,
  });
  const o = new THREE.Mesh(plain, m);
  o.frustumCulled = false; // its height is only known to the shader
  o.renderOrder = -9;
  m.addEventListener('dispose', () => { flood.level.value = 0; });
  // it stays in the picture lists while dry, so its shader is ready, but costs nothing: no triangles are drawn
  const all = plain.index!.count;
  o.onBeforeRender = () => plain.setDrawRange(0, flood.level.value > 0.005 ? all : 0);
  return o;
}
