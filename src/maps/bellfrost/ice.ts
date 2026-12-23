import * as THREE from 'three';
import { patch } from '../../render/material';
import type { Assets } from '../../world/assets';
import { ICE, lakeDist } from './plan';

/** How strongly the northern lights show in the ice, 0 to 1. */
export const AURORA = { value: 0 };

/** Colour of thick ice seen from above: you look past surface cracks to sheets of white hanging in blue-green depth. */
const LAKE = /* glsl */ `{
  vec3 V = normalize(cameraPosition - vWPos);
  vec2 q = vWPos.xz/13.0, slip = -V.xz/max(V.y, 0.3)/13.0*0.72; // where the bent ray has moved to one metre down
  vec3 top = texture2D(uIce, q).rgb, fine = texture2D(uIce, q.yx*2.7 + 0.2).rgb;
  float murk = texture2D(uIce, q*0.7 + slip*1.6).b;
  vec3 c = mix(vec3(0.006,0.050,0.085), vec3(0.020,0.190,0.245), smoothstep(0.25, 0.85, murk));
  float sheet = 0.0;
  for (int i=1;i<7;i++) { float d = float(i)*0.13; sheet += texture2D(uIce, q + slip*d).r*(1.0 - d); }
  c += vec3(0.10,0.36,0.44)*sheet*0.20;
  c += vec3(0.20,0.52,0.60)*(texture2D(uIce, q*1.6 + slip*0.5).g*0.35 + texture2D(uIce, q*1.6 + slip*1.1).g*0.18);
  c = mix(c, vec3(0.62,0.80,0.88), clamp(top.r*0.75 + fine.g*0.35, 0.0, 0.9));
  diffuseColor.rgb = c;
  glint = top.r;
  // wind-blown snow in tongues, thick along the shore, cleared where someone walked
  float w1 = texture2D(uNoise, vec2(vWPos.x*0.030 + vWPos.z*0.012, vWPos.z*0.085)).r, w2 = texture2D(uNoise, vWPos.xz*0.55).g;
  float lie = smoothstep(0.50, 0.72, w1*0.72 + w2*0.30 + smoothstep(-2.6, -0.2, vShore)*0.42);
  float tr = texture2D(uTracks, (vWPos.xz - uTrackRect.xy)*uTrackRect.zw).r;
  snowK = lie*(1.0 - 0.75*tr);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSnowTint*(0.92+0.16*w2), snowK*0.94);
}`;

/** Curtains of light far overhead, seen only as they slide across the ice. */
const AURORA_GLOW = /* glsl */ `if (uAurora > 0.0) {
  vec3 R = reflect(normalize(vWPos - cameraPosition), vec3(0.0,1.0,0.0));
  vec2 sky = vWPos.xz*0.018 + R.xz/max(R.y, 0.2)*0.5;
  float fold = texture2D(uNoise, sky*0.35 + vec2(uTime*0.004, 0.0)).r, band = abs(fract(sky.x*0.9 + fold*1.7 + uTime*0.006) - 0.5)*2.0;
  float ray = 0.55 + 0.45*texture2D(uNoise, vec2(sky.x*3.0 + fold*2.0, sky.y*0.12 + uTime*0.01)).g, curtain = pow(1.0 - band, 3.0)*ray;
  totalEmissiveRadiance += (mix(vec3(0.03,0.85,0.45), vec3(0.42,0.16,0.80), smoothstep(0.35, 0.75, texture2D(uNoise, sky*0.5 + 0.3).b))*curtain*0.75)*uAurora*(1.0 - snowK*0.75);
}`;

export function buildLake(A: Assets): THREE.Mesh {
  const g = new THREE.PlaneGeometry(27, 22, 72, 60).rotateX(-Math.PI / 2), p = g.getAttribute('position'), shore = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) shore[i] = lakeDist(p.getX(i), p.getZ(i));
  g.setAttribute('aShore', new THREE.BufferAttribute(shore, 1));
  const idx = g.index!.array, keep: number[] = [];
  for (let i = 0; i < idx.length; i += 3) if (Math.min(shore[idx[i]], shore[idx[i + 1]], shore[idx[i + 2]]) < 1) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(keep);
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.13, envMapIntensity: 1.6 }), {
    vertexHead: 'attribute float aShore; varying float vShore;', vertexBody: 'vShore = aShore;',
    fragHead: 'varying float vShore; uniform sampler2D uIce, uTracks; uniform vec4 uTrackRect; uniform float uAurora; float glint = 0.0;',
    color: LAKE,
    surface: 'roughnessFactor = mix(roughnessFactor, 0.6, glint*0.7); normal = normalize(normal + (texture2D(uNoise, vWPos.xz*0.35).rgb - 0.5)*0.05*(1.0-snowK));' + AURORA_GLOW,
  });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { s.uniforms.uIce = { value: A.tex['ice.webp'] }; s.uniforms.uAurora = AURORA; base.call(mat, s, r); };
  const m = new THREE.Mesh(g, mat);
  m.position.y = ICE;
  m.receiveShadow = true;
  return m;
}

/** Standing ice: bright rims, dark cores and a blue that seems to come from inside. */
export const ICE_LOOK = {
  snow: 0.62, rim: 0.9,
  color: /* glsl */ `{
    float n1 = texture2D(uNoise, vec2(vWPos.x*0.32 + vWPos.z*0.2, vWPos.y*0.045)).r, n2 = texture2D(uNoise, vec2(vWPos.x*1.1 - vWPos.z, vWPos.y*0.16)).g;
    float face = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    vec3 c = mix(vec3(0.50,0.74,0.84), vec3(0.055,0.270,0.370), smoothstep(0.35, 0.95, face)*(0.55+0.6*n1));
    diffuseColor.rgb = mix(c, vec3(0.74,0.88,0.94), smoothstep(0.52, 0.78, n2)*0.5);
  }`,
  surface: 'roughnessFactor = mix(0.16, 0.7, snowK); metalnessFactor = 0.0; totalEmissiveRadiance += vec3(0.010,0.075,0.110)*(1.0-snowK)*(0.6 + texture2D(uNoise, vWPos.xy*0.12).r);',
};
