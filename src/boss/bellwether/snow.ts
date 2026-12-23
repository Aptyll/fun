import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { settings } from '../../game/settings';
import { patch, U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { rng } from '../../world/layout';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FLOES = 7;
/** A place where the ice gives way. `stage` runs from 0 whole over 1 broken through to 2 frozen over again. */
export interface Hole { at: THREE.Vector3; stage: number; seed: number }
export interface Ball { at: THREE.Vector3; turn: THREE.Quaternion; size: number }

/** What the fight does to the lake: water where the ice broke with floes bobbing in it, and snowballs. One draw call each, and none while there are none. */
export class LakeIce {
  readonly group = new THREE.Group();
  private water: THREE.InstancedMesh; private floes: THREE.InstancedMesh; private balls: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();

  constructor(private most: number, balls: number, private radius: number) {
    // cracks run out first, then the middle drops away, then new ice closes over it. The instance colour carries stage and seed
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.08, transparent: true, depthWrite: false, envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), {
      vertexHead: 'varying vec2 vDisc; varying vec3 vState;', vertexBody: 'vDisc = position.xz*1.75; vState = instanceColor;', fragHead: 'varying vec2 vDisc; varying vec3 vState;',
      color: /* glsl */ `{
        float S = vState.x*2.0, r = length(vDisc), a = atan(vDisc.y, vDisc.x), seed = vState.y*6.0;
        float rag = texture2D(uNoise, vec2(cos(a), sin(a))*0.23 + seed).r - 0.5, fine = texture2D(uNoise, vDisc*0.35 + seed).g;
        float open = smoothstep(0.86, 1.0, S)*(1.0 - smoothstep(1.25, 1.98, S)*0.0), R = 1.0 + rag*0.34, in_ = smoothstep(R, R - 0.05, r)*open;
        // cracks: spokes and a broken ring, drawn from the middle outwards
        float spokes = 1.0; for (int i = 0; i < 7; i++) { float b = float(i)*0.8976 + seed + sin(float(i)*5.1 + seed)*0.35, d = abs(sin(a - b - (fine - 0.5)*0.5))*r; if (cos(a - b) > 0.0) spokes = min(spokes, d); }
        float grow = clamp(S*1.35, 0.0, 1.0)*1.7, line = smoothstep(0.055, 0.015, spokes)*smoothstep(grow, grow - 0.25, r)*smoothstep(1.75, 1.2, r);
        line = max(line, smoothstep(0.05, 0.015, abs(r - R*0.62 - (fine - 0.5)*0.25))*smoothstep(0.45, 0.7, S));
        float skin = smoothstep(1.45, 1.95, S)*in_, lip = smoothstep(0.13, 0.02, abs(r - R))*open;
        vec3 deep = mix(vec3(0.004,0.030,0.060), vec3(0.010,0.085,0.120), fine);
        vec3 frozen = mix(vec3(0.10,0.34,0.42), vec3(0.55,0.75,0.85), smoothstep(0.35, 0.75, fine));
        diffuseColor.rgb = mix(deep, frozen, skin);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86,0.95,1.0), max(lip, line*(1.0 - in_)));
        diffuseColor.a = max(in_, max(lip, line)*0.95)*(1.0 - smoothstep(1.90, 2.0, S));
      }`,
      surface: 'normal = normalize(normal + (texture2D(uNoise, vWPos.xz*0.5 + uTime*0.03).rgb - 0.5)*0.35*step(vState.x, 0.72)); roughnessFactor = mix(0.08, 0.4, step(0.72, vState.x));',
    });
    this.water = new THREE.InstancedMesh(disc, mat, most);
    this.water.setColorAt(0, new THREE.Color());
    const r = rng(77), slab = new THREE.CylinderGeometry(1, 0.86, 0.26, 5), p = slab.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 0.86 + 0.3 * Math.sin(a * 2 + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    const flat = slab.toNonIndexed(); flat.computeVertexNormals();
    this.floes = new THREE.InstancedMesh(flat, patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.36, 0.64, 0.76), roughness: 0.25 }), { rim: 0.8, snow: 0.6 }), most * FLOES);
    const ico = new THREE.IcosahedronGeometry(1, 5).deleteAttribute('normal').deleteAttribute('uv'), g = mergeVertices(ico), b = g.getAttribute('position'), n = V(); // joined corners shade round, as snow does
    const lumps = Array.from({ length: 14 }, () => V(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
    for (let i = 0; i < b.count; i++) { n.fromBufferAttribute(b, i); const k = 0.90 + 0.13 * lumps.reduce((m, l) => Math.max(m, l.dot(n) > 0.75 ? (l.dot(n) - 0.75) * 4 : 0), 0); b.setXYZ(i, n.x * k, n.y * k, n.z * k); }
    g.computeVertexNormals();
    this.balls = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.80, 0.84, 0.95), roughness: 0.85 }), { rim: 0.9, lit: 0.6 }), balls);
    this.balls.castShadow = this.floes.castShadow = true;
    this.water.receiveShadow = this.floes.receiveShadow = this.balls.receiveShadow = true;
    for (const o of [this.water, this.floes, this.balls]) { o.frustumCulled = false; o.visible = false; o.count = 0; this.group.add(o); }
    this.water.renderOrder = 1;
  }

  /** Lets shaders be prepared before anything is seen. */
  ready() { for (const o of [this.water, this.floes, this.balls]) o.visible = true; }

  update(holes: Hole[], balls: Ball[], t: number) {
    const { m, q, e, radius } = this, c = new THREE.Color();
    let n = 0;
    holes.slice(0, this.most).forEach((h, i) => {
      m.compose(V(h.at.x, h.at.y + 0.02, h.at.z), q.identity(), V(radius * 1.75, 1, radius * 1.75));
      this.water.setMatrixAt(i, m);
      this.water.setColorAt(i, c.setRGB(h.stage / 2, h.seed, 0));
      if (h.stage < 1) return;
      const r = rng(1 + h.seed * 1000), pop = Math.min(1, (h.stage - 1) * 14), sink = THREE.MathUtils.smoothstep(h.stage, 1.72, 1.96);
      for (let k = 0; k < FLOES; k++) {
        const a = (k / FLOES) * 6.283 + r(), d = radius * (k === 0 ? 0.15 : 0.62 + 0.3 * r()), s = radius * (0.17 + 0.17 * r()), up = Math.sin(pop * Math.PI) * (0.5 + r() * 0.5);
        const tip = (0.10 + 0.25 * r()) * (1 - sink) + Math.sin(pop * Math.PI) * 0.7;
        e.set(Math.sin(t * 1.3 + k * 2) * tip, a * 3, Math.cos(t * 1.1 + k) * tip);
        m.compose(V(h.at.x + Math.cos(a) * d, h.at.y - 0.02 + Math.sin(t * 1.6 + k * 1.7) * 0.03 + up - sink * 0.3, h.at.z + Math.sin(a) * d), q.setFromEuler(e), V(s, 0.8, s));
        this.floes.setMatrixAt(n++, m);
      }
    });
    this.water.count = Math.min(holes.length, this.most); this.floes.count = n; this.balls.count = balls.length;
    balls.forEach((b, i) => this.balls.setMatrixAt(i, m.compose(b.at, b.turn, V(b.size, b.size, b.size))));
    for (const o of [this.water, this.floes, this.balls]) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; }
    if (this.water.count) this.water.instanceColor!.needsUpdate = true;
  }

  dispose() { this.group.removeFromParent(); for (const o of [this.water, this.floes, this.balls]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } }
}

/** The snowstorm it hides in: white air that thickens with distance from the hero. Drawn under the warnings, so nothing dangerous is ever hidden. */
export class Whiteout {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** 0 clear to 1 blind. */
  thick = 0;

  constructor(pipe: Pipeline, sight: number) {
    const mat = additive(pipe, /* glsl */ `varying vec3 vView, vWorld;
      void main(){ vec4 w = modelMatrix*vec4(position, 1.0), v = viewMatrix*w; vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v; }`, /* glsl */ `
      varying vec3 vView, vWorld; uniform vec3 uHero, uAirlit; uniform float uThick, uSight;
      void main(){
        float z = viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r);
        vec3 p = cameraPosition + vWorld*(z/-vView.z); vec2 q = p.xz - uHero.xz; float d = length(q);
        // two sheets of driven snow over a body of white air
        float a = texture2D(uNoise, p.xz*vec2(0.020, 0.055) - vec2(uTime*0.22, uTime*0.05)).r, b = texture2D(uNoise, p.xz*vec2(0.045, 0.16) - vec2(uTime*0.46, uTime*0.07)).g, c = texture2D(uNoise, p.xz*0.012 - uTime*0.03).b;
        float gust = a*0.55 + b*0.45, near = smoothstep(uSight - 0.6, uSight + 3.4, d + (a - 0.5)*3.0);
        float k = uThick*clamp(near*(0.80 + 0.30*gust) + smoothstep(0.55, 0.85, gust)*0.22*smoothstep(1.2, 3.0, d), 0.0, 0.95);
        vec3 snow = mix(vec3(0.42,0.52,0.80), vec3(0.86,0.90,1.02), smoothstep(0.25, 0.80, gust*0.75 + c*0.3))*uAirlit;
        gl_FragColor = vec4(snow*k, k);
      }`, { uHero: U.uHero, uAirlit: U.uAirlit, uThick: { value: 0 }, uSight: { value: sight } });
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -4;
  }

  update(at: THREE.Vector3) {
    this.mesh.visible = this.thick > 0.01;
    this.mesh.position.set(at.x, at.y + 6.4, at.z);
    this.mesh.material.uniforms.uThick.value = this.thick * (settings.calm ? 0.85 : 1);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
