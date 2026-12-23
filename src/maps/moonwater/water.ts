import * as THREE from 'three';
import { pebbles } from '../../world/probe';
import { DRAFT } from '../../render/draft';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import type { Assets } from '../../world/assets';
import { type Pieces } from '../../world/land';
import { rimDist as edgeDist, heightAt } from '../../world/layout';
import { place } from '../../world/scatter';
import { buildFlood, floodLevel } from './flood';
import { Mirror } from './mirror';
import { at, BRINKS, CHANNEL, CRAGS, drained, FOUNTAIN, LOWER, POOLS, SPRINGS, TURN, UPPER, waterLevel } from './plan';

/** A fall of water: where it leaves the stone, which way it heads, how wide it is and where it lands. */
export interface Fall { x: number; y: number; z: number; heading: number; w: number; to: number; throw: number }

const spill = (u: number, v: number, w: number, y: number, to: number, thrown = 0.55): Fall => { const [x, z] = at(u, v); return { x, y, z, heading: TURN, w, to, throw: thrown }; };
// the second brink's water lands on the shelf below, so shelf.ts draws it
export const FALLS: Fall[] = [
  spill(-20, -9.4, 0.86, UPPER + 5.79, -0.12, 2.3), // the broken aqueduct
  spill(-8.6, -7.55, 1.2, UPPER - 0.14, -0.12), spill(-20, 7.6, 1.2, -0.14, LOWER - 0.12), spill(-2.4, 7.6, 1.2, -0.14, LOWER - 0.12),
  // over the cliff: the sheet slides to the edge first, so it starts a little inland
  ...BRINKS.slice(0, 1).map((b) => spill(b.u, b.v - 1.0, b.w, LOWER - 0.12, -46, 6.2)),
];
/** Where falls land in a pool: x, z, height of the water, strength. Rings spread from here. */
const LANDINGS = FALLS.filter((f) => f.to > -5).map((f) => new THREE.Vector4(f.x + Math.sin(f.heading) * f.throw, f.z + Math.cos(f.heading) * f.throw, f.to, f.y - f.to > 3 ? 1 : 0.55));

export const HEAD = /* glsl */ `
uniform sampler2D tDepth, tWorld, uNoise; uniform vec2 uRes, uNF; uniform float uTime;
float viewZ(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }`;

/** The painted night sky every water here reflects, and rings that spread from a point. */
export const NIGHT = /* glsl */ `
      vec2 rings(vec2 d, float k, float speed){ float r=length(d)+1e-3; return d/r*sin(r*k-uTime*speed); }
      vec3 night(vec3 r){
        float up=clamp(r.y,0.,1.);
        vec3 c=mix(vec3(0.085,0.185,0.315), vec3(0.030,0.078,0.165), smoothstep(0.3,0.9,up));
        vec2 q=r.xz/max(up,0.2);
        float cloud=texture2D(uNoise, q*0.10+vec2(uTime*0.0012,0.3)).b*0.7+texture2D(uNoise,q*0.27+0.2).r*0.3;
        const vec3 M=vec3(-0.180,0.680,-0.711);
        float m=dot(r,M), disc=smoothstep(0.99900,0.99945,m), glow=exp(-(1.0-m)*130.0);
        c+=vec3(0.15,0.25,0.38)*smoothstep(0.42,0.75,cloud)*(0.35+1.8*glow);
        float seas=texture2D(uNoise, r.xz*3.1).r;
        c+=vec3(1.25,1.5,1.75)*disc*(0.35+1.0*smoothstep(0.3,0.7,seas))+vec3(0.16,0.32,0.56)*glow;
        vec2 s=q*21.0, cell=floor(s); float h=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5);
        float big=fract(h*7919.0); vec2 off=(fract(vec2(h*3571.0,h*6121.0))-0.5)*0.6; // few stars, scattered off the grid, most of them faint
        c+=vec3(0.45,0.55,0.7)*step(0.972,h)*smoothstep(0.10+0.12*big,0.0,length(fract(s)-0.5-off))*(0.12+0.75*big*big*big)*(0.8+0.2*sin(uTime*1.3+h*900.0));
        return c;
      }`;

export const premultiplied = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;

/**
 * Still water over the flooded terraces. It is drawn after the solid world, so it can read that picture, bent, for
 * what lies under the surface. What stands above it comes from a true mirror (mirror.ts), and where that is empty there is
 * painted night sky with a low moon in it. `world` holds what can show in it.
 */
export function* buildWater(A: Assets, pipe: Pipeline, world: THREE.Object3D): Pieces<THREE.Mesh> {
  const pos: number[] = [], edge: number[] = [], idx: number[] = [], STEP = 0.5, tops = new Map<number, number[]>();
  for (const p of POOLS) {
    const y = waterLevel(p), nu = Math.ceil((p.u[1] - p.u[0]) / STEP), nv = Math.ceil((p.v[1] - p.v[0]) / STEP), id = new Map<number, number>();
    const corner = (i: number, j: number) => at(Math.min(p.u[0] + i * STEP, p.u[1]), Math.min(p.v[0] + j * STEP, p.v[1]));
    const vert = (i: number, j: number) => {
      const k = j * (nu + 1) + i, [x, z] = corner(i, j);
      let v = id.get(k);
      if (v === undefined) { id.set(k, (v = pos.length / 3)); pos.push(x, y, z); edge.push(edgeDist(x, z)); }
      return v;
    };
    const wet: boolean[] = [];
    for (let j = 0; j <= nv; j++, yield) for (let i = 0; i <= nu; i++) { const [x, z] = corner(i, j); wet.push(edgeDist(x, z) > -0.5 && heightAt(x, z) < y + 0.05); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i;
      if (!(wet[k] || wet[k + 1] || wet[k + nu + 1] || wet[k + nu + 2])) continue;
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
      let top = tops.get(y);
      if (!top) tops.set(y, (top = []));
      for (const q of [a, c, b, b, c, d]) top.push(pos[q * 3], y, pos[q * 3 + 2]);
    }
  }
  const sinks = (y: number) => y === LOWER + waterLevel({ ...POOLS[0], y: 0 });
  const mirror = new Mirror([...[...tops].map(([y, p]) => ({
    surface: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), y: () => (sinks(y) ? y - drained.value : y),
  })), floodLevel]); // the flood last, so its layer is easy to find
  // grass and paving lie too low to show, and the cliff only shows its underside
  yield* mirror.collect(world, (o) => o.material === A.cliffs.mat || o.geometry.userData.flat === true);
  yield;
  const k = pos.length / 3, [c0, c1] = CHANNEL.v;
  for (const [u, v] of [[-1, c0], [1, c0], [-1, c1], [1, c1]]) { const [x, z] = at(CHANNEL.u + u * CHANNEL.half, v); pos.push(x, CHANNEL.y, z); edge.push(9); }
  idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    ...premultiplied,
    defines: { LANDINGS: LANDINGS.length },
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uHero: U.uHero, uDrafts: U.uDrafts, uGroundMap: U.uGroundMap, uGroundRect: U.uGroundRect, uGlowMap: U.uGlowMap, uSunMap: U.uSunMap, uSunRect: U.uSunRect, uLand: { value: LANDINGS }, uDrained: drained, tMirror: { value: mirror.target.texture } },
    vertexShader: 'attribute float aEdge; uniform float uDrained; varying float vEdge; varying vec3 vP; void main(){ vEdge=aEdge; vP=position; if (vP.y<-1.0) vP.y-=uDrained; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: HEAD + /* glsl */ `
      varying vec3 vP; varying float vEdge; uniform sampler2D tMirror; uniform float uDrained; uniform vec3 uHero; uniform sampler2D uGroundMap, uGlowMap, uSunMap; uniform vec4 uGroundRect, uSunRect, uLand[LANDINGS];
      ${NIGHT} ${DRAFT.water}
      void main(){
        vec2 suv=gl_FragCoord.xy/uRes; float mz=viewZ(gl_FragCoord.z), sz=viewZ(texture2D(tDepth,suv).r);
        if (sz<mz-0.004) discard;
        float bed=texture2D(uGroundMap,(vP.xz-uGroundRect.xy)*uGroundRect.zw).a*4.0-2.0, deep=vP.y-bed;
        if (deep<0.0) discard;
        vec3 ray=vP-cameraPosition; float dist=length(ray); ray/=dist;
        // --- surface: two slow swells, fine shimmer, and rings from whatever disturbs it
        vec2 t=vec2(uTime,-uTime);
        vec2 n=(texture2D(uNoise,vP.xz*0.060+t*0.0060).rg-0.5)*0.55+(texture2D(uNoise,vP.zx*0.21-t.yx*0.013).gr-0.5)*0.35;
        n*=0.085; vec2 calm=n*0.35; float foam=0.0;
        for (int i=0;i<LANDINGS;i++){
          vec2 d=vP.xz-uLand[i].xy; float r=length(d);
          if (abs(uLand[i].z-(uLand[i].z<-1.0?uDrained:0.0)-vP.y)>0.05 || r>7.0) continue;
          float k=uLand[i].w*exp(-r*0.55);
          n+=rings(d+0.25*(texture2D(uNoise,vP.xz*0.2).rg-0.5),8.0,7.5)*0.06*k;
          float churn=texture2D(uNoise,d*0.55-normalize(d+1e-3)*uTime*0.22).g;
          foam+=smoothstep(0.42,0.85,churn+exp(-r*r*1.4/uLand[i].w)*0.7-0.22-r*0.10)*uLand[i].w;
        }
        vec2 hd=vP.xz-uHero.xz; float hr=length(hd);
        if (uHero.y<vP.y+0.05 && hr<4.0) { n+=rings(hd,10.0,8.0)*0.11*exp(-hr*1.25); foam+=0.5*smoothstep(0.06,0.0,abs(hr-0.34-0.03*sin(uTime*7.0))); }
        vec3 ring=ringed(vP.xz); n+=ring.xy*0.30; foam+=ring.z*0.55;
        vec3 N=normalize(vec3(n.x,1.0,n.y));
        // --- under the surface
        float under=max(0.0,sz-mz);
        vec2 bent=suv+n*0.5*min(under,0.6)/dist*22.0;
        float bz=viewZ(texture2D(tDepth,bent).r);
        if (bz<mz-0.004) { bent=suv; bz=sz; }
        vec3 seen=texture2D(tWorld,bent).rgb; under=min(bz-mz,1.6);
        vec2 suv2=(vP.xz-uSunRect.xy)*uSunRect.zw;
        vec3 pool=texture2D(uGlowMap,suv2).rgb; float moonlit=smoothstep(0.1,0.8,texture2D(uSunMap,suv2).r);
        float web=1.0-abs(texture2D(uNoise,vP.xz*0.23+n*0.8+t*0.010).r-texture2D(uNoise,vP.xz*0.23+0.4-n*0.8-t*0.008).g)*5.0;
        seen*=1.0+max(web,0.0)*1.1*moonlit*smoothstep(0.0,0.15,deep);
        vec3 body=vec3(0.010,0.050,0.072)*(0.45+0.9*moonlit)+pool*vec3(0.05,0.10,0.11);
        vec3 col=mix(body,seen,exp(-under*vec3(3.0,1.6,1.2)));
        // --- mirrored world
        vec3 R=reflect(ray,N); R.y=abs(R.y);
        vec3 R2=reflect(ray,normalize(vec3(calm.x+(n.x-calm.x)*0.25,1.0,calm.y+(n.y-calm.y)*0.25))); // the moon stays round while the shore shivers
        vec3 mirror=night(vec3(R2.x,abs(R2.y),R2.z)); 
        // the mirror picture is flipped left to right; ripples push the read about, further along the view than across it
        vec2 push=vec2(-n.x*0.9,n.y*1.9)*14.0/dist, m=vec2(1.0-suv.x,suv.y);
        vec4 held=texture2D(tMirror,m+push)*0.5+texture2D(tMirror,m+push*1.7+vec2(0.0,2.5/uRes.y))*0.25+texture2D(tMirror,m+push*0.4-vec2(0.0,2.5/uRes.y))*0.25;
        // a painter's mirror: what stands in the water is lifted, so its colour carries in the dark
        mirror=mirror*(1.0-held.a)+min(held.rgb*1.8+held.a*vec3(0.004,0.009,0.018),vec3(6.0))*vec3(0.92,0.98,1.0);
        // moonlight breaks into sparks where the surface is rough; coarse enough to be glints, since pixel-sized ones look like static
        vec2 fine=(texture2D(uNoise,vP.xz*0.62+t*0.030,1.0).rg+texture2D(uNoise,vP.zx*0.85-t.yx*0.036,1.0).gr-1.0)*0.9+n*2.0;
        float spark=pow(max(0.0,dot(reflect(ray,normalize(vec3(fine.x,1.0,fine.y))),vec3(-0.180,0.680,-0.711))),220.0);
        float path=exp(-pow(abs(dot(ray.xz,vec2(0.711,-0.180)))*9.0,2.0)); // they gather in a lane toward the moon
        mirror+=vec3(0.9,1.15,1.35)*smoothstep(0.72,1.0,spark)*path*0.8*(1.0-0.8*held.a);
        float F=0.54+0.46*pow(1.0-max(0.0,dot(-ray,N)),3.0);
        F*=smoothstep(0.0,0.10,deep)*0.75+0.25;
        col=mix(col,mirror,F);
        // --- moving light, a thin bright lip at the shore, and foam
        float lip=smoothstep(0.045,0.0,abs(deep-0.030-0.012*sin(uTime*0.9+texture2D(uNoise,vP.xz*0.3).r*12.0)));
        foam=clamp(foam,0.0,1.0)+lip*0.16;
        col+=vec3(0.30,0.46,0.55)*foam*(0.35+0.65*moonlit+pool*0.5);
        float a=smoothstep(0.0,0.035,deep)*smoothstep(-0.1,0.9,vEdge); // thins out where it slides over the cliff
        gl_FragColor=vec4(col*a,a);
      }`,
  });
  const o = new THREE.Mesh(g, m);
  o.onBeforeRender = (r, _, cam) => mirror.render(r, cam as THREE.PerspectiveCamera, pipe.soft.uRes.value.x, pipe.soft.uRes.value.y, world, pipe.lean);
  m.addEventListener('dispose', () => mirror.dispose());
  o.renderOrder = -10;
  o.add(buildFlood(pipe, mirror.target.texture));
  return o;
}

/** Springs on the crags across the drop: each spills from the edge its rock turns to the camera. */
function* springs(A: Assets): Pieces<Fall[]> {
  const out: Fall[] = [];
  for (const [i, off, w] of SPRINGS) {
    yield;
    const c = CRAGS[i], drop = pebbles(A.canyon.geo[c.k], place(c.x, c.y, c.z, c.ry, c.s ?? 1));
    const top = (z: number) => drop(c.x + off, 40, c.z + z)?.point;
    let edge: THREE.Vector3 | undefined;
    for (let z = 0; z < 16; z += 0.4) { const p = top(z); if (!p || (edge && p.y < edge.y - 2.5)) break; edge = p; }
    if (edge) out.push({ x: edge.x, y: edge.y + 0.1, z: edge.z - 0.6, heading: 0, w, to: edge.y - 44, throw: 2.6 });
  }
  return out;
}

/** Sheets of falling water: streaks stretched down a curved ribbon, breaking up as they drop. */
export function* buildFalls(A: Assets, pipe: Pipeline): Pieces<THREE.Object3D[]> {
  const pos: number[] = [], q: number[] = [], idx: number[] = [], sink: number[] = [];
  const ribbon = (f: Fall, layer: number) => {
    const N = 22, H = f.y - f.to, fx = Math.sin(f.heading), fz = Math.cos(f.heading), base = pos.length / 3, w = f.w * (1 - layer * 0.12), out = f.throw * (1 + layer * 0.14);
    for (let i = 0; i <= N; i++) {
      // even steps in time give the parabola of falling water; a long drop needs its rows closer to the top
      const t = i / N, long = H > 20, y = f.y - H * (long ? Math.max(0, t - 0.12) ** 2 * 1.29 : t * t) + 0.02, o = out * (long ? Math.min(1, t * 2.2) : t), wide = w * (1 + 0.25 * t * t) * 0.5;
      for (const s of [-1, 1]) {
        sink.push(f.to < -1 && !long ? t * t : 0);
        pos.push(f.x + fx * o + fz * s * wide, y, f.z + fz * o - fx * s * wide);
        q.push((s + 1) / 2 * f.w + layer * 3.7 + f.x, f.y - y + (long ? o * 0.4 : 0), H, (s + 1) / 2);
      }
      if (i < N) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  };
  for (const f of FALLS) { ribbon(f, 0); ribbon(f, 1); }
  for (const f of yield* springs(A)) ribbon(f, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFall', new THREE.Float32BufferAttribute(q, 4));
  g.setAttribute('aSink', new THREE.Float32BufferAttribute(sink, 1));
  g.setIndex(idx);
  const falls = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...premultiplied, side: THREE.DoubleSide, uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uDrained: drained },
    vertexShader: 'attribute vec4 aFall; attribute float aSink; uniform float uDrained; varying vec4 vF; varying vec3 vP; void main(){ vF=aFall; vP=position; vP.y-=uDrained*aSink; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: HEAD + /* glsl */ `varying vec4 vF; varying vec3 vP;
      void main(){
        float sz=viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r), soft=clamp((sz-viewZ(gl_FragCoord.z)+0.05)/0.15,0.,1.); if (soft<=0.0) discard;
        float drop=vF.y, fall=sqrt(drop+0.05), along=fall*1.4+drop*0.22-uTime*1.5;
        float sway=(texture2D(uNoise,vec2(vF.x*0.11,along*0.07)).b-0.5)*1.1;
        float a=texture2D(uNoise,vec2((vF.x+sway)*0.42,along*0.19)).g, b=texture2D(uNoise,vec2((vF.x+sway*0.6)*1.35+0.3,along*0.34)).r;
        float streak=smoothstep(0.30,0.80,a*0.6+b*0.5), torn=smoothstep(0.0,0.9,drop/vF.z);
        float side=smoothstep(0.02,0.14+0.12*torn,min(vF.w,1.0-vF.w)+(b-0.55)*0.16);
        float body=mix(0.80,0.42,torn)+streak*0.55-torn*(1.0-streak)*0.55;
        float al=clamp(body,0.0,0.95)*side*soft*(vF.z>20.0?smoothstep(0.0,0.35,drop)*0.9+0.1*streak:1.0);
        float far=smoothstep(-2.0,-34.0,vP.y); al*=1.0-far*far;
        vec3 c=mix(vec3(0.035,0.115,0.165),vec3(0.62,0.86,1.0),streak*0.75+0.12*smoothstep(0.25,0.0,drop));
        c=mix(c,vec3(0.16,0.25,0.38),far*0.8);
        gl_FragColor=vec4(c*al,al);
      }`,
  }));
  falls.renderOrder = -9;

  // drifting spray where each fall lands, and over the brink of the long ones
  const N = 16, spots: number[] = [], r: number[] = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const f of FALLS) for (let i = 0; i < N; i++) {
    const far = f.to < -5, s = f.w * (rnd() - 0.5) * 1.3, o = far ? f.throw * (0.3 + rnd()) : f.throw;
    spots.push(f.x + Math.sin(f.heading) * o + Math.cos(f.heading) * s, far ? f.y - 2 - rnd() * 16 : f.to, f.z + Math.cos(f.heading) * o - Math.sin(f.heading) * s, (far ? 3.2 : f.y - f.to > 3 ? 1.5 : 0.8) * (0.7 + rnd() * 0.6));
    r.push(rnd(), rnd());
  }
  const sg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  sg.index = pl.index; sg.setAttribute('position', pl.getAttribute('position')); sg.setAttribute('uv', pl.getAttribute('uv'));
  sg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
  sg.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(r), 2));
  sg.instanceCount = r.length / 2;
  const spray = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    ...premultiplied, uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise },
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec2 aR; varying vec2 vUv; varying float vA; varying float vK; uniform float uTime;
      void main(){ vUv=uv; vK=aR.x; float t=fract(uTime*(0.22+0.2*aR.y)+aR.x); vA=smoothstep(0.,.2,t)*(1.-t);
        vec4 v=viewMatrix*vec4(aAt.xyz+vec3((aR.y-0.5)*t*1.2, aAt.w*(0.12+0.45*t), t*0.5),1.); v.xy+=position.xy*aAt.w*(0.55+0.9*t); gl_Position=projectionMatrix*v; }`,
    fragmentShader: HEAD + /* glsl */ `varying vec2 vUv; varying float vA, vK;
      void main(){ float r=length(vUv-0.5)*2.0, n=texture2D(uNoise,vUv*0.35+vK*7.0+vec2(0.,-uTime*0.03)).r;
        float sz=viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r), soft=clamp((sz-viewZ(gl_FragCoord.z)+0.1)/0.7,0.,1.);
        float a=pow(max(0.,1.-r),1.4)*smoothstep(0.2,0.8,n)*vA*0.42*soft; gl_FragColor=vec4(vec3(0.42,0.62,0.78)*a,a*0.7); }`,
  }));
  spray.renderOrder = -8;
  return [falls, spray, ...fountain(pipe)];
}

/** Thin jets arcing out of the plaza fountain, bowl by bowl. The basin's own water is a still disc of light. */
function fountain(pipe: Pipeline): THREE.Object3D[] {
  const [x, z] = FOUNTAIN, y = heightAt(x, z), pos: number[] = [], q: number[] = [], idx: number[] = [];
  const jet = (a: number, r0: number, y0: number, r1: number, y1: number, up: number, w: number) => {
    const N = 10, base = pos.length / 3, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i <= N; i++) {
      const t = i / N, r = r0 + (r1 - r0) * t, h = y0 + (y1 - y0) * t * t + up * t * (1 - t) * 4;
      for (const k of [-1, 1]) { pos.push(x + c * r - s * k * w, y + h, z + s * r + c * k * w); q.push(a * 3 + k * 0.1, t * 2, 3, (k + 1) / 2); }
      if (i < N) { const b = base + i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  };
  for (let i = 0; i < 10; i++) jet((i / 10) * 6.283, 0.73, 2.36, 0.88, 1.66, 0.03, 0.045);
  for (let i = 0; i < 11; i++) { const j = Math.sin(i * 7.3); jet((i / 11) * 6.283 + 0.1 + j * 0.2, 1.34, 1.66, 1.52 + j * 0.05, 0.3, 0.03, 0.05 + 0.03 * Math.abs(Math.sin(i * 3.1))); }
  for (let i = 0; i < 5; i++) jet((i / 5) * 6.283 + 0.3, 0.05, 2.95, 0.5, 2.36, 0.32, 0.035);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(idx);
  const jets = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...premultiplied, side: THREE.DoubleSide, uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise },
    vertexShader: 'attribute vec4 aFall; varying vec4 vF; void main(){ vF=aFall; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: HEAD + /* glsl */ `varying vec4 vF; void main(){
      float sz=viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r); if (sz<viewZ(gl_FragCoord.z)-0.03) discard;
      float s=texture2D(uNoise,vec2(vF.x*0.7,vF.y*0.25-uTime*0.55)).r, a=smoothstep(0.0,0.4,min(vF.w,1.-vF.w))*(0.35+0.65*smoothstep(0.35,0.7,s));
      gl_FragColor=vec4(vec3(0.55,0.85,1.0)*a*0.42,a*0.3); }`,
  }));
  jets.renderOrder = -7;
  const disc = (r: number, h: number) => {
    const o = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...premultiplied, uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise },
      vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: HEAD + /* glsl */ `varying vec2 vQ; void main(){
        float sz=viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r); if (sz<viewZ(gl_FragCoord.z)-0.004) discard;
        float r=length(vQ), a=atan(vQ.y,vQ.x), n=texture2D(uNoise,vQ*0.3+uTime*0.02).g, w=sin(r*16.0-uTime*7.0+n*5.0);
        vec3 seen=texture2D(tWorld,gl_FragCoord.xy/uRes+vec2(w,n-0.5)*0.0012).rgb;
        vec3 c=seen*0.45+vec3(0.02,0.075,0.115)+vec3(0.20,0.36,0.46)*(smoothstep(0.55,1.0,w)*0.30+smoothstep(0.6,0.8,n)*0.35);
        gl_FragColor=vec4(c,1.0); }`,
    }));
    o.position.set(x, y + h, z);
    o.renderOrder = -8;
    return o;
  };
  return [disc(2.25, 0.32), disc(1.18, 1.62), disc(0.62, 2.33), jets];
}
