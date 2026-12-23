import * as THREE from 'three';
import { patch, U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { over, WATER_HEAD, waterUniforms } from './brook';
import { heightAt, noise2, smooth } from './layout';

/**
 * Warm mineral pools: water that has built its own basins, each spilling into the next. A map mixes `poolFloor` into the height of its ground,
 * places `buildTerraces` with its scenery and `buildPoolWater` in the glow layer. Shallow enough to walk through.
 */
export interface Pool { x: number; z: number; rx: number; rz: number; level: number; seed: number }

const DEEP = 0.34, APRON = 1.7, TAU = Math.PI * 2;
/** How far the rim lies from the middle at an angle, as a share of the pool's radius. */
const lobe = (p: Pool, a: number) => 1 + (noise2(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + 5, p.seed) - 0.5) * 0.42 + (noise2(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9, p.seed + 1) - 0.5) * 0.12;
const rimAt = (p: Pool, a: number, out = 0): [number, number] => { const q = lobe(p, a); return [p.x + Math.cos(a) * (p.rx * q + out), p.z + Math.sin(a) * (p.rz * q + out)]; };

/** Metres to the rim: negative in the water. */
export function poolDist(p: Pool, x: number, z: number) {
  const u = (x - p.x) / p.rx, v = (z - p.z) / p.rz, q = Math.hypot(u, v);
  return (q - lobe(p, Math.atan2(v, u))) * Math.min(p.rx, p.rz);
}
export const nearestPool = (pools: Pool[], x: number, z: number) => Math.min(...pools.map((p) => poolDist(p, x, z)));

/** Ground height with the pools in it. List them from the lowest to the highest. */
export function poolFloor(pools: Pool[], x: number, z: number, h: number) {
  for (const p of pools) {
    const d = poolDist(p, x, z), rim = p.level + 0.05;
    if (d <= 0) h = p.level + 0.02 - DEEP * smooth(0, -0.75, d);
    else if (d < APRON) h = Math.max(h, h + (rim - h) * smooth(APRON, 0.05, d));
  }
  return h;
}

const CREAM = new THREE.Color('#f3ead8'), WARM = new THREE.Color('#d8b48c'), ROSE = new THREE.Color('#c08a74'), TEAL = new THREE.Color('#9cc4b4'), WET = new THREE.Color('#7a6656');

/** The basins' rims and the small steps their overflow has left below them. */
export function buildTerraces(pools: Pool[]): THREE.Mesh {
  const pos: number[] = [], color: number[] = [], run: number[] = [], idx: number[] = [], c = new THREE.Color();
  for (const p of pools) {
    const N = Math.ceil((TAU * Math.max(p.rx, p.rz)) / 0.13), base = pos.length / 3, lip = [[-0.42, -0.30], [-0.2, -0.13], [-0.1, 0.035], [-0.02, 0.075], [0.08, 0.07], [0.16, 0.0]] as const, ROWS = 15, all = lip.length + ROWS;
    for (let i = 0; i <= N; i++) {
      const a = ((i % N) / N) * TAU, n = noise2(Math.cos(a) * 4 + 7, Math.sin(a) * 4 + 7, p.seed + 3), scallop = Math.abs(Math.sin(a * Math.round(p.rx * 7) * 0.5 + n * 5)), low = (n - 0.5) * 0.05;
      lip.forEach(([o, y], k) => {
        const [x, z] = rimAt(p, a, o + (k > 2 ? scallop * 0.06 : 0));
        pos.push(x, p.level + y + (k > 1 ? low : 0), z); run.push(i * 0.13, k * 0.1);
        c.copy(k < 2 ? TEAL : CREAM).multiplyScalar(k < 2 ? 0.85 : 0.95 + n * 0.12); color.push(c.r, c.g, c.b);
      });
      for (let k = 0; k < ROWS; k++) {
        // steps: flat treads with round fronts, laid over the slope the ground already has here
        const t = (k + 1) / ROWS, stair = 4, f = (t * stair + n * 1.3) % 1, bulge = (0.10 + 0.07 * scallop) * smooth(0, 0.5, f) * smooth(1, 0.75, f), [x, z] = rimAt(p, a, 0.16 + scallop * 0.06 + t * (APRON - 0.35) * (0.75 + n * 0.4));
        pos.push(x, Math.min(p.level + 0.02, heightAt(x, z) + 0.06 + bulge) - (k === ROWS - 1 ? 0.22 : 0), z); run.push(i * 0.13, 0.6 + t * APRON);
        c.copy(CREAM).lerp(WARM, smooth(0.1, 0.6, t + n * 0.3)).lerp(ROSE, smooth(0.55, 0.8, n) * 0.55).lerp(WET, smooth(0.6, 1, t) * 0.75).multiplyScalar(0.80 + 0.28 * smooth(0.2, 0.7, f)); color.push(c.r, c.g, c.b);
      }
      if (i < N) for (let k = 0; k < all - 1; k++) { const q = base + i * all + k; idx.push(q, q + all, q + 1, q + 1, q + all, q + all + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 2));
  g.setIndex(idx.reverse());
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), {
    lit: 0.25, rim: 0.3,
    vertexHead: 'attribute vec2 aRun; varying vec2 vRun;', vertexBody: 'vRun = aRun;', fragHead: 'varying vec2 vRun; float film = 0.0;',
    color: /* glsl */ `{
      float grain = texture2D(uNoise, vWPos.xz*0.9 + vWPos.y).r, band = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y*7.0)*0.35).g;
      diffuseColor.rgb *= 0.74 + 0.30*grain + 0.26*band;
      // a thin film of water keeps running down the steps
      float s = texture2D(uNoise, vec2(vRun.x*0.55, vRun.y*0.22 - uTime*0.16)).r*0.6 + texture2D(uNoise, vec2(vRun.x*1.7 + 0.3, vRun.y*0.4 - uTime*0.27)).g*0.5;
      film = smoothstep(0.50, 0.78, s)*smoothstep(0.35, 0.7, texture2D(uNoise, vec2(vRun.x*0.16, 0.4)).b)*smoothstep(0.1, 0.4, vRun.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.95,0.98), film*0.55);
    }`,
    surface: 'roughnessFactor = mix(0.42, 0.12, film);',
  }));
  m.receiveShadow = true;
  return m;
}

/** The water in the pools and the steam over them. */
export function buildPoolWater(pipe: Pipeline, pools: Pool[]): THREE.Object3D[] {
  const shared = waterUniforms(pipe), pos: number[] = [], edge: number[] = [], idx: number[] = [], N = 64, R = 7;
  for (const p of pools) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) for (let k = 0; k <= R; k++) {
      const a = ((i % N) / N) * TAU, t = k / R, [x, z] = rimAt(p, a, 0.02);
      pos.push(p.x + (x - p.x) * t, p.level, p.z + (z - p.z) * t); edge.push(1 - t, p.seed);
      if (i < N && k < R) { const q = base + i * (R + 1) + k; idx.push(q, q + 1, q + R + 1, q + 1, q + R + 2, q + R + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2)); g.setIndex(idx);
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...over, side: THREE.DoubleSide, uniforms: { ...shared, uHero: U.uHero },
    vertexShader: 'attribute vec2 aEdge; varying vec2 vE; varying vec3 vP; void main(){ vP=position; vE=aEdge; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: WATER_HEAD + /* glsl */ `varying vec2 vE; varying vec3 vP; uniform vec3 uHero;
      void main(){
        vec2 suv=gl_FragCoord.xy/uRes; float mz=viewZ(gl_FragCoord.z), sz=viewZ(texture2D(tDepth,suv).r); if (sz<mz-0.004) discard;
        vec3 ray=normalize(vP-cameraPosition); float t=uTime;
        vec2 n=(texture2D(uNoise,vP.xz*0.21+vec2(t*0.013,t*0.009)).rg-0.5)+(texture2D(uNoise,vP.xz*0.63-vec2(t*0.021,-t*0.016)).gr-0.5)*0.6;
        // bubbles rise here and there and leave a ring
        vec2 cell=floor(vP.xz*1.1), f=fract(vP.xz*1.1)-0.5; vec3 h=fract(sin(vec3(dot(cell,vec2(12.7,78.2)),dot(cell,vec2(39.3,11.1)),dot(cell,vec2(73.1,52.2)))+vE.y)*4375.5);
        float beat=fract(t*0.35+h.x), br=length(f-(h.xy-0.5)*0.5), ring=h.z>0.6 ? smoothstep(0.05,0.0,abs(br-beat*0.36))*(1.0-beat) : 0.0;
        vec2 hd=vP.xz-uHero.xz; float hr=length(hd); if (hr<2.6 && abs(uHero.y-vP.y)<0.9) n+=normalize(hd+1e-3)*sin(hr*12.0-t*8.0)*0.7*exp(-hr*1.7);
        n+=ringed(vP.xz).xy*1.5;
        vec3 N=normalize(vec3(n.x*0.3+ring*f.x,1.0,n.y*0.3+ring*f.y));
        vec2 bent=suv+n*vec2(1.0,0.7)*0.012*smoothstep(0.0,0.15,vE.x); float bz=viewZ(texture2D(tDepth,bent).r); if (bz<mz-0.004){ bent=suv; bz=sz; }
        float sunny=day(vP), under=clamp(bz-mz,0.0,1.0);
        vec3 bed=texture2D(tWorld,bent).rgb;
        float web=1.0-abs(texture2D(uNoise,vP.xz*0.36+n*0.12+t*0.015).r-texture2D(uNoise,vP.xz*0.36+0.4-n*0.12-t*0.013).g)*6.0;
        bed*=1.0+max(web,0.0)*0.9*(0.3+sunny);
        // milky turquoise, palest at the rim
        vec3 body=mix(vec3(0.16,0.62,0.66),vec3(0.015,0.30,0.40),smoothstep(0.0,0.62,vE.x+(texture2D(uNoise,vP.xz*0.3).b-0.5)*0.35))*uAirlit*(0.38+0.75*sunny);
        vec3 col=mix(body,bed*vec3(0.62,1.0,1.0),exp(-under*vec3(5.5,3.4,3.2)));
        float F=0.04+0.96*pow(1.0-max(0.0,dot(-ray,N)),4.0); vec3 Q=reflect(ray,N);
        col=mix(col,uGleam*(0.6+0.4*Q.y),clamp(F*1.5+0.05,0.0,0.7));
        col+=vec3(1.5,1.2,0.9)*uAirlit*pow(max(0.0,dot(normalize(Q),normalize(vec3(-0.40,0.80,-0.42)))),70.0)*sunny*1.5;
        float lip=smoothstep(0.10,0.0,abs(vE.x-0.035-0.02*sin(t*1.1+dot(vP.xz,vec2(2.7,3.1)))))*0.5;
        col+=vec3(0.62,0.80,0.82)*uAirlit*(lip+ring*0.6)*(0.35+0.6*sunny);
        gl_FragColor=vec4(col,1.0)*smoothstep(0.0,0.03,vE.x);
      }`,
  }));
  water.renderOrder = -10;

  const at: number[] = [], rnd: number[] = [];
  let seed = 23;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const p of pools) for (let i = 0; i < Math.round(p.rx * p.rz * 4); i++) { const [x, z] = rimAt(p, r() * TAU), q = Math.sqrt(r()); at.push(p.x + (x - p.x) * q, p.level, p.z + (z - p.z) * q, 1.3 + r() * 1.5); rnd.push(r(), r()); }
  const sg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  sg.index = pl.index; sg.setAttribute('position', pl.getAttribute('position')); sg.setAttribute('uv', pl.getAttribute('uv'));
  sg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); sg.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 2));
  sg.instanceCount = rnd.length / 2;
  const steam = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    ...over, uniforms: { ...shared, uWind: U.uWind },
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec2 aR; varying vec2 vUv; varying float vA, vK; varying vec3 vP; uniform float uTime; uniform vec2 uWind;
      void main(){ float s=0.075+0.05*aR.y, t=fract(uTime*s+aR.x), a=aR.y*6.28+t*1.4, c=cos(a), n=sin(a); vUv=uv; vK=aR.x; vA=smoothstep(0.,.18,t)*(1.-t)*(1.-t)*1.6; vP=aAt.xyz;
        float high=step(0.8,aR.y); vec3 p=aAt.xyz+vec3(t*t*(0.9+uWind.x*1.6)*(1.0+high)+sin(uTime*0.4+aR.x*9.)*0.2*t, 0.15+t*mix(2.3,8.0,high), t*0.3); vec4 v=viewMatrix*vec4(p,1.);
        v.xy+=mat2(c,n,-n,c)*position.xy*aAt.w*(0.8+1.5*t)*(1.0+high*0.8*t); gl_Position=projectionMatrix*v; }`,
    fragmentShader: WATER_HEAD + /* glsl */ `varying vec2 vUv; varying float vA, vK; varying vec3 vP;
      void main(){ float soft=clamp((viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z))/0.7,0.,1.), r=length(vUv-0.5)*2.0, n=texture2D(uNoise,vUv*0.35+vK*7.0+uTime*0.012).r*0.65+texture2D(uNoise,vUv*0.9-vK*3.0-uTime*0.02).g*0.45;
        float a=vA*smoothstep(1.0,0.15,r)*smoothstep(0.30,0.72,n)*soft*0.62; if (a<0.003) discard;
        gl_FragColor=vec4(mix(vec3(0.60,0.70,0.86),vec3(1.20,1.04,0.92),day(vP)*0.75)*uAirlit*a,a*0.7); }`,
  }));
  steam.frustumCulled = false;
  steam.renderOrder = 4;
  return [water, steam];
}
