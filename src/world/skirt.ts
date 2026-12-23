import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { U } from '../render/material';
import { floorAt } from '../game/ground';
import { edgeDist, pathDist, rng } from './layout';
import { over, WATER_HEAD, waterUniforms } from './brook';

// What a blade tears off loose ground as it goes round just above it: a low, thin skirt along the outer edge of its path that leans the way the blade went,
// and fine grains that fall back within half a second. Snow in Bellfrost, sand in Golden Reach.

/** Sunlit and shaded colour of the ground it is torn from, and how much of it lies on the paving, and how much of the picture under it goes into its colour. */
const POWDER: Record<string, { lit: THREE.Color; shade: THREE.Color; paved: number; own: number }> = {
  bellfrost: { lit: new THREE.Color(0.98, 0.84, 0.80), shade: new THREE.Color(0.42, 0.38, 0.66), paved: 0.5, own: 0.12 },
  reach: { lit: new THREE.Color(1.0, 0.47, 0.18), shade: new THREE.Color(0.46, 0.18, 0.10), paved: 0.12, own: 0.55 },
};
const TURN = 0.2; // seconds the blade takes to come round
const LIFE = 0.6; // and how long each stretch of the skirt stands
const SPOTS = 24; // places around the ring where the ground is felt for
const AROUND = 120, UP = 5, GRAINS = 420;

export class Skirt {
  readonly mesh: THREE.Mesh;
  private u = { uAt: { value: new THREE.Vector4(0, 0, 0, 1) }, uWhen: { value: new THREE.Vector2(-9, 0) }, uSun: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSeed: { value: 0 }, uOwn: { value: 0 }, uGive: { value: new Float32Array(SPOTS) } };

  constructor(pipe: Pipeline) {
    // one mesh for both, so it is one draw: x is the way round (0 to 1), y the height, z is 0 for the skirt; a grain has its own number in z and its corner in x and y
    const pos: number[] = [], grain: number[] = [], idx: number[] = [], r = rng(77);
    for (let i = 0; i <= AROUND; i++) for (let k = 0; k <= UP; k++) {
      pos.push(i / AROUND, k / UP, 0); grain.push(0, 0, 0);
      if (i < AROUND && k < UP) { const q = i * (UP + 1) + k; idx.push(q, q + UP + 1, q + 1, q + 1, q + UP + 1, q + UP + 2); }
    }
    for (let i = 0; i < GRAINS; i++) {
      const b = pos.length / 3, own = [r(), r(), r()];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 1); grain.push(...own); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aOwn', new THREE.Float32BufferAttribute(grain, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...over, side: THREE.DoubleSide, uniforms: { ...waterUniforms(pipe), ...this.u },
      vertexShader: /* glsl */ `attribute vec3 aOwn; uniform vec4 uAt; uniform vec2 uWhen; uniform float uTime, uGive[${SPOTS}]; varying vec4 vQ; varying float vGive; varying vec3 vP;
        void main(){
          bool grain = position.z > 0.5; float round_ = grain ? aOwn.x : position.x, a = uWhen.y + round_*6.28318, t = (uTime - uWhen.x - round_*${TURN.toFixed(2)})/${LIFE.toFixed(2)};
          vec2 out_ = vec2(sin(a), cos(a)), way = vec2(out_.y, -out_.x); float R = uAt.w;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vQ = vec4(0.0); vP = vec3(0.0);
          float s = fract(a/6.28318)*${SPOTS.toFixed(1)}; int k = int(s); vGive = mix(uGive[k], uGive[(k + 1) % ${SPOTS}], fract(s));
          if (grain && (t <= 0.0 || t >= 1.0 || fract(aOwn.x*7.0) > vGive)) return;
          t = clamp(t, 0.0, 1.0); // the skirt's corners stay in place before their turn, or its triangles would be drawn out across the screen
          if (grain) { // thrown out along the blade's way, back on the ground at the end
            float go = 0.35 + aOwn.y*0.9, high = 0.10 + 0.34*aOwn.z*aOwn.z; vec3 p = uAt.xyz;
            p.xz += out_*(R*(0.95 + 0.08*aOwn.z) + go*t*0.75) + way*go*t*1.1; p.y += 0.03 + high*4.0*t*(1.0 - t);
            vec4 v = viewMatrix*vec4(p, 1.0); v.xy += position.xy*(0.012 + 0.022*aOwn.y*aOwn.y); vP = p; vQ = vec4(position.xy, t, 1.0); gl_Position = projectionMatrix*v;
          } else {
            float y = position.y, rise = (1.0 - exp(-t*14.0))*(1.0 - t*0.75); vec3 p = uAt.xyz;
            float lean = y*0.75 + t*0.45; p.xz += out_*(R*0.97 + (0.18 + 0.36*rise)*y + 0.26*t*(0.2 + y)) + way*lean; p.y += 0.02 + (y - 0.35*y*y)*0.50*rise;
            vP = p; vQ = vec4(round_, y, t, 0.0); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
          }
        }`,
      fragmentShader: WATER_HEAD + /* glsl */ `uniform vec3 uSun, uShade; uniform vec4 uAt; uniform float uSeed, uOwn; varying vec4 vQ; varying vec3 vP; varying float vGive;
        void main(){
          float mz = viewZ(gl_FragCoord.z), sz = viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r), a; if (sz < mz - 0.004) discard;
          float t = vQ.z, sun = day(vP), side = 0.5 + 0.5*dot(normalize(vP.xz - uAt.xz), vec2(-0.64, -0.77));
          vec3 c = mix(uShade, uSun, clamp(0.12 + sun*(0.55 + 0.45*side), 0.0, 1.0));
          if (vQ.w > 0.5) a = smoothstep(1.0, 0.5, length(vQ.xy))*smoothstep(1.0, 0.8, t);
          else { // long torn strands, open at the top and gone in stretches. The noise is read on a slant: one row of it alone can be dark from end to end
            float u = vQ.x*uAt.w*6.283 + uSeed*9.0, y = vQ.y, n = texture2D(uNoise, vec2(u*0.11 - y*0.08, u*0.073 + y*0.08)).r, m = texture2D(uNoise, vec2(u*0.31 - y*0.16, u*0.19 + y*0.20)).g, gap = texture2D(uNoise, vec2(u*0.05, u*0.083)).b;
            float strand = texture2D(uNoise, vec2(u*0.95 - y*0.25, u*0.57 + y*0.10)).r - 0.5, edge = 0.80 + strand*(0.3 + 0.9*y) + (n - 0.5)*1.5 + (m - 0.5)*1.1 + (gap - 0.5)*0.5 - y*0.85 - t*0.6 - (1.0 - vGive)*1.1;
            a = smoothstep(0.0, 0.32, edge)*smoothstep(0.0, 0.04, t)*(0.95 - 0.40*y)*smoothstep(0.0, 0.12, y + 0.04)*smoothstep(1.0, 0.35, t);
            c = mix(uShade, c, clamp(0.35 + 0.75*y + 0.55*(1.0 - smoothstep(0.0, 0.45, edge)) + strand*0.8, 0.0, 1.0)); // shaded at its foot, sunlit where it frays
          }
          c = mix(c*uAirlit, texture2D(tWorld, gl_FragCoord.xy/uRes).rgb*1.7, uOwn); // the very ground it lies over, only fresher
          gl_FragColor = vec4(c*a, a);
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 1; this.mesh.name = 'skirt';
    this.mesh.onBeforeRender = () => { const t = U.uTime.value - this.u.uWhen.value.x; if (t < 0 || t > TURN + LIFE) this.mesh.visible = false; }; // costs nothing once it has settled
  }

  /** The blade starts at `heading` and goes all the way round, `radius` metres out. */
  raise(time: number, at: THREE.Vector3, heading: number, radius: number, map: string) {
    const P = POWDER[map]; if (!P) return;
    this.u.uAt.value.set(at.x, at.y, at.z, radius); this.u.uWhen.value.set(time, heading); this.u.uSun.value.copy(P.lit); this.u.uShade.value.copy(P.shade);
    for (let i = 0; i < SPOTS; i++) {
      const a = (i / SPOTS) * Math.PI * 2, x = at.x + Math.sin(a) * radius, z = at.z + Math.cos(a) * radius;
      this.u.uGive.value[i] = edgeDist(x, z) < 0.2 || Math.abs(floorAt(x, z) - at.y) > 0.35 ? 0 : pathDist(x, z) < 0 ? P.paved : 1;
    }
    this.u.uOwn.value = P.own; this.u.uSeed.value = Math.random(); // never torn the same way twice
    this.mesh.visible = true;
  }
}
