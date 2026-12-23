import * as THREE from 'three';
import { U } from '../render/material';

const FAR = 172, TOP = 86, FOOT = -40; // metres from the lamp, and above and below its ground. The camera sees no further than 240
const PARTS = 10; // the ring is cut up so that whatever is out of the picture costs nothing: the usual view from above draws none of it, or a piece or two near the ends of the map

const VERT = /* glsl */ `attribute float aTurn; varying float vTurn, vRise; varying vec3 vDir;
void main(){ vTurn = aTurn; vRise = position.y; vDir = vec3(position.x, 0.0, position.z); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`;

const FRAG = /* glsl */ `varying float vTurn, vRise; varying vec3 vDir;
uniform sampler2D uNoise; uniform float uTime; uniform vec3 uHigh, uMid, uBand, uFar, uNear; uniform vec2 uSunward;
// whole numbers of repeats around the ring, so the picture has no seam
float n(float times, float row){ return textureLod(uNoise, vec2(vTurn*times, row), 3.0).r; }
/** Height of a row of cliffs: broad tables with steep sides, a few narrow towers, and gaps to look through. */
float cliffs(float times, float row, float tall){
  float broad = smoothstep(0.40, 0.52, n(times, row)), step2 = smoothstep(0.50, 0.57, n(times*2.0, row + 0.31)), tower = smoothstep(0.62, 0.68, n(times*2.0, row + 0.57))*broad;
  float worn = n(times*5.0, row + 0.13) - 0.5;
  return tall*(0.10 + broad*0.44 + step2*0.24 + tower*0.30) + worn*tall*0.10;
}
void main(){
  float up = max(vRise, 0.0)/${TOP}.0, sun = 0.5 + 0.5*dot(normalize(vDir).xz, uSunward);
  // the last light lies along the edge of the world, wider and warmer where the sun went down
  vec3 band = mix(uMid, uBand, 0.55 + 0.45*sun);
  vec3 col = mix(band, uMid, smoothstep(0.08, 0.32 + 0.10*sun, up));
  col = mix(col, uHigh, smoothstep(0.16, 0.66, up));
  // long thin clouds, lit from below
  float drift = uTime*0.00012;
  float c = textureLod(uNoise, vec2(vTurn*3.0 + drift, up*1.5), 2.5).r*0.65 + textureLod(uNoise, vec2(vTurn*8.0 + drift*2.0, up*5.0 + 0.4), 2.0).g*0.35;
  float cloud = smoothstep(0.50, 0.72, c)*smoothstep(0.10, 0.24, up)*(1.0 - smoothstep(0.55, 0.95, up));
  col = mix(col, mix(uMid*1.12, uBand, (0.35 + 0.65*sun)*(1.0 - smoothstep(0.15, 0.6, up))), cloud*0.5);
  // three rows of cliffs, each nearer one darker, all of them paler at the foot where the mist lies
  vec3 sky = min(col, band);
  for (int i=0;i<3;i++){
    float k = float(i), h = cliffs(3.0 + 2.0*k, 0.17 + 0.29*k, 30.0 - 8.5*k), soft = max(fwidth(vRise), 0.06) + 0.35*(2.0 - k)*0.5;
    vec3 rock = mix(mix(sky, uFar, 0.42), uNear, k*0.5);
    rock = mix(rock, mix(uFar, band, 0.55), 0.85*smoothstep(13.0 - 3.0*k, -2.0, vRise));
    col = mix(col, rock, smoothstep(h + soft, h - soft, vRise));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/** What stands at the end of the view when a scene looks along the ground: far cliffs, a band of last light, and the sky above it. */
export function buildHorizon(lamp: THREE.Vector3) {
  const colors = { high: new THREE.Color(), mid: new THREE.Color(), band: new THREE.Color(), far: new THREE.Color(), near: new THREE.Color() }, sunward = new THREE.Vector2(0, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uNoise: U.uNoise, uTime: U.uTime, uHigh: { value: colors.high }, uMid: { value: colors.mid }, uBand: { value: colors.band }, uFar: { value: colors.far }, uNear: { value: colors.near }, uSunward: { value: sunward } },
  });
  const parts = new THREE.Group();
  for (let i = 0; i < PARTS; i++) {
    const steps = 8, at: number[] = [], turn: number[] = [], index: number[] = [];
    for (let s = 0; s <= steps; s++) {
      const u = (i + s / steps) / PARTS, a = u * Math.PI * 2;
      for (const y of [FOOT, TOP]) { at.push(Math.sin(a) * FAR, y, Math.cos(a) * FAR); turn.push(u); }
      if (s < steps) { const v = s * 2; index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aTurn', new THREE.Float32BufferAttribute(turn, 1));
    g.setIndex(index);
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 50; // last, so only what shows is painted
    parts.add(m);
  }
  parts.position.set(lamp.x, 0, lamp.z);
  return { parts, colors, sunward };
}
export type Horizon = ReturnType<typeof buildHorizon>;
