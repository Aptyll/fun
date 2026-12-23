import * as THREE from 'three';
import { DRAFT } from '../render/draft';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { Pieces } from './land';
import { edgeDist, heightAt, type P2 } from './layout';

/** A sheet of falling water: where it leaves the stone, which way it heads, how wide it is, the height it falls to, and how far out it lands. */
export interface Fall { x: number; y: number; z: number; heading: number; w: number; to: number; out: number }

/**
 * A small clear stream for any map: water lying in whatever hollow the ground has below `level`, moving along `flow`, and the falls that
 * feed it and carry it off. Moonwater Gardens has its own great mirror; this one is shallow, bright and cheap: one read of the finished
 * picture for the bed, no reflection pass.
 */
export interface Brook { level: number; area: [x0: number, z0: number, x1: number, z1: number]; flow: P2[]; falls: Fall[]; /** The falling water thins out where the hero stands behind it. */ parts?: boolean; /** Colours foam, falls and glints, for light that is not the sun's. */ tint?: THREE.Color }

export const waterUniforms = (pipe: Pipeline) => ({ ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uSunMap: U.uSunMap, uSunRect: U.uSunRect, uGleam: U.uGleam, uAirlit: U.uAirlit, uDrafts: U.uDrafts });
export const WATER_HEAD = /* glsl */ `
uniform sampler2D tDepth, tWorld, uNoise, uSunMap; uniform vec4 uSunRect; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uGleam, uAirlit;
float viewZ(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
${DRAFT.water}
float day(vec3 p){ return smoothstep(0.1, 0.8, texture2D(uSunMap, (p.xz - uSunRect.xy)*uSunRect.zw).r); }`;
export const over = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;

export function* buildBrook(pipe: Pipeline, { level, area: [x0, z0, x1, z1], flow, falls, parts, tint = new THREE.Color(1, 1, 1) }: Brook): Pieces<THREE.Object3D[]> {
  const shared = waterUniforms(pipe);

  // --- the surface, wherever the bed lies under it. Each corner knows its depth, the way the water runs there and how fast
  const S = 0.2, nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S), pos: number[] = [], run: number[] = [], deep: number[] = [], idx: number[] = [], id = new Map<number, number>();
  const line = flow.map(([x, z]) => new THREE.Vector2(x, z)), P = new THREE.Vector2(), D = new THREE.Vector2(), way = new THREE.Vector2();
  const vert = (i: number, j: number) => {
    const k = j * (nx + 1) + i, had = id.get(k);
    if (had !== undefined) return had;
    const x = x0 + i * S, z = z0 + j * S;
    P.set(x, z); way.set(0, 0);
    let along = 0, best = Infinity, s0 = 0;
    for (let n = 1; n < line.length; n++) {
      D.subVectors(line[n], line[n - 1]);
      const L = D.length(), t = THREE.MathUtils.clamp((x - line[n - 1].x) * D.x / (L * L) + (z - line[n - 1].y) * D.y / (L * L), 0, 1), d = P.distanceTo(D.clone().multiplyScalar(t).add(line[n - 1]));
      way.addScaledVector(D, 1 / L / (0.15 + d * d * d));
      if (d < best) { best = d; along = s0 + t * L; }
      s0 += L;
    }
    way.normalize();
    id.set(k, pos.length / 3);
    pos.push(x, level, z); run.push(way.x, way.y, along / s0); deep.push(level - heightAt(x, z), edgeDist(x, z));
    return pos.length / 3 - 1;
  };
  for (let j = 0; j < nz; j++, yield) for (let i = 0; i < nx; i++) {
    const wet = [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => { const x = x0 + (i + a) * S, z = z0 + (j + b) * S; return heightAt(x, z) < level + 0.02 && edgeDist(x, z) > -0.45; });
    if (!wet) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
  g.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 2));
  g.setIndex(idx);
  const lands = falls.filter((f) => f.to > level - 1).map((f) => new THREE.Vector3(f.x + Math.sin(f.heading) * f.out, f.z + Math.cos(f.heading) * f.out, Math.min(f.w, 1.3)));
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...over, defines: { LANDS: Math.max(1, lands.length) }, uniforms: { ...shared, uHero: U.uHero, uTint: { value: tint }, uLand: { value: lands.length ? lands : [new THREE.Vector3(1e4, 1e4, 0)] } },
    vertexShader: 'attribute vec3 aRun; attribute vec2 aDeep; varying vec3 vP, vR; varying vec2 vD; void main(){ vP=position; vR=aRun; vD=aDeep; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: WATER_HEAD + /* glsl */ `
      varying vec3 vP, vR; varying vec2 vD; uniform vec3 uHero, uTint, uLand[LANDS];
      void main(){
        vec2 suv=gl_FragCoord.xy/uRes; float mz=viewZ(gl_FragCoord.z), sz=viewZ(texture2D(tDepth,suv).r);
        if (sz<mz-0.004 || vD.x<0.0) discard;
        vec3 ray=normalize(vP-cameraPosition);
        vec2 w=normalize(vR.xy), s=vec2(-w.y,w.x); float fast=0.25+0.75*smoothstep(0.12,0.5,vR.z);
        // two layers of ripples carried downstream, drawn out along the way they go. Two copies half a beat apart hide where they start over
        float cyc=uTime*0.45; vec2 q=vec2(dot(vP.xz,s)*1.5, dot(vP.xz,w)*0.55), n=vec2(0.0); float streak=0.0;
        for (int i=0;i<2;i++){ float f=fract(cyc+float(i)*0.5), k=1.0-abs(f*2.0-1.0); vec2 u=q-vec2(0.0,(f-0.5)*1.7*fast)+float(i)*0.37;
          vec3 a=texture2D(uNoise,u*0.33).rgb, b=texture2D(uNoise,u*0.85+0.2).rgb; n+=((a.rg-0.5)+(b.gr-0.5)*0.7)*k; streak+=(a.b*0.55+b.r*0.5)*k; }
        float foam=0.0;
        for (int i=0;i<LANDS;i++){ vec2 d=vP.xz-uLand[i].xy; float r=length(d)/max(uLand[i].z,0.4); if (r>4.5) continue;
          n+=normalize(d+1e-3)*sin(r*9.0-uTime*8.0+texture2D(uNoise,vP.xz*0.4).r*4.0)*0.55*exp(-r*1.1);
          foam+=smoothstep(0.38,0.75,texture2D(uNoise,d*0.8-normalize(d+1e-3)*uTime*0.3).g+0.55*exp(-r*r*1.5)-r*0.13); }
        vec2 hd=vP.xz-uHero.xz; float hr=length(hd);
        if (hr<2.4 && abs(uHero.y-vP.y)<0.7) n+=normalize(hd+1e-3)*sin(hr*13.0-uTime*9.0)*0.6*exp(-hr*2.0);
        n+=ringed(vP.xz).xy*1.5;
        vec3 N=normalize(vec3(n.x*0.34,1.0,n.y*0.34));
        vec2 bent=suv+n*vec2(1.0,0.7)*0.010*smoothstep(0.0,0.2,vD.x);
        float bz=viewZ(texture2D(tDepth,bent).r); if (bz<mz-0.004) { bent=suv; bz=sz; }
        float sunny=day(vP), under=min(bz-mz,1.2);
        vec3 bed=texture2D(tWorld,bent).rgb;
        float web=1.0-abs(texture2D(uNoise,vP.xz*0.42+n*0.10+uTime*0.018).r-texture2D(uNoise,vP.xz*0.42+0.4-n*0.10-uTime*0.015).g)*6.0;
        bed*=1.0+max(web,0.0)*1.3*sunny*smoothstep(0.02,0.15,vD.x);
        vec3 body=vec3(0.030,0.125,0.115)*uAirlit*(0.35+0.9*sunny);
        vec3 col=mix(body,bed*vec3(0.80,1.0,0.94),exp(-under*vec3(2.4,1.3,1.35)));
        float F=0.05+0.95*pow(1.0-max(0.0,dot(-ray,N)),4.0);
        vec3 R=reflect(ray,N);
        col=mix(col,uGleam*(0.55+0.35*R.y),clamp(F*1.6+0.06,0.0,0.75));
        float glint=pow(max(0.0,dot(normalize(R),normalize(vec3(0.42,0.80,-0.42)))),90.0);
        col+=vec3(1.5,1.15,0.75)*uAirlit*uTint*glint*sunny*1.6;
        float lip=smoothstep(0.075,0.0,abs(vD.x-0.045-0.02*sin(uTime*1.3+dot(vP.xz,vec2(3.1,2.3)))))*0.35;
        foam=clamp(foam,0.0,1.0)*0.85+lip+smoothstep(0.62,0.80,streak)*0.30*fast+smoothstep(1.1,0.1,vD.y)*smoothstep(0.42,0.62,streak)*0.7;
        col+=vec3(0.50,0.58,0.58)*uAirlit*uTint*foam*(0.30+0.75*sunny);
        float a=smoothstep(0.0,0.05,vD.x)*smoothstep(-0.42,-0.1,vD.y);
        gl_FragColor=vec4(col*a,a);
      }`,
  }));
  water.renderOrder = -10;
  return [water, ...buildFalls(pipe, falls, false, parts, tint)];
}

/** Only the falling water and its spray, for water that leaves some other pool. `warm` makes the spray steam: bigger, slower, rising. */
export function buildFalls(pipe: Pipeline, falls: Fall[], warm = false, parts = false, tint = new THREE.Color(1, 1, 1)): THREE.Object3D[] {
  const shared = waterUniforms(pipe);
  // --- falling water
  const fp: number[] = [], fq: number[] = [], fi: number[] = [];
  for (const f of falls) for (const layer of [0, 1]) {
    const N = 20, H = f.y - f.to, long = H > 12, fx = Math.sin(f.heading), fz = Math.cos(f.heading), base = fp.length / 3, w = f.w * (1 - layer * 0.2), out = f.out * (1 + layer * 0.16);
    for (let i = 0; i <= N; i++) {
      const t = i / N, y = f.y - H * (long ? t ** 1.8 : t * t), o = out * (long ? Math.min(1, t * 2.4) : t), half = w * (1 + 0.3 * t) * 0.5;
      for (const s of [-1, 1]) { fp.push(f.x + fx * o + fz * s * half, y, f.z + fz * o - fx * s * half); fq.push(((s + 1) / 2) * f.w + layer * 3.7 + f.x, f.y - y, H, (s + 1) / 2); }
      if (i < N) { const k = base + i * 2; fi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('aFall', new THREE.Float32BufferAttribute(fq, 4)); fg.setIndex(fi);
  const sheet = new THREE.Mesh(fg, new THREE.ShaderMaterial({
    ...over, side: THREE.DoubleSide, defines: parts ? { PARTS: 1 } : {}, uniforms: { ...shared, uHero: U.uHero, uTint: { value: tint } },
    vertexShader: 'attribute vec4 aFall; varying vec4 vF; varying vec3 vP; void main(){ vF=aFall; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: WATER_HEAD + /* glsl */ `varying vec4 vF; varying vec3 vP; uniform vec3 uHero, uTint;
      void main(){
        float soft=clamp((viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.05)/0.15,0.,1.); if (soft<=0.0) discard;
        float drop=vF.y, along=sqrt(drop+0.05)*1.4+drop*0.22-uTime*1.5, torn=smoothstep(0.0,0.9,drop/vF.z);
        float a=texture2D(uNoise,vec2(vF.x*0.55,along*0.19)).g, b=texture2D(uNoise,vec2(vF.x*1.6+0.3,along*0.34)).r, streak=smoothstep(0.30,0.80,a*0.6+b*0.5);
        float side=smoothstep(0.02,0.16+0.12*torn,min(vF.w,1.0-vF.w)+(b-0.55)*0.18);
        float al=clamp(mix(0.70,0.38,torn)+streak*0.6-torn*(1.0-streak)*0.45,0.0,0.92)*side*soft*smoothstep(0.0,0.12,drop+0.03), gone=smoothstep(10.0,34.0,drop); al*=1.0-gone;
        #ifdef PARTS
        vec3 to=uHero+vec3(0.0,0.9,0.0)-cameraPosition, me=vP-cameraPosition; float far=length(to), here=dot(me,to/far);
        al*=1.0-0.88*smoothstep(1.7,0.6,length(me-to/far*here)+(b-0.5)*0.7)*smoothstep(-0.5,0.3,far-here)*smoothstep(9.0,7.0,length(vP.xz-uHero.xz));
        #endif
        vec3 c=mix(vec3(0.10,0.20,0.22),vec3(0.86,0.96,1.0),streak*0.8+0.1)*uAirlit*uTint*(0.45+0.65*day(vP));
        gl_FragColor=vec4(mix(c,uGleam*0.8,smoothstep(4.0,24.0,drop)*0.7)*al,al);
      }`,
  }));
  sheet.renderOrder = -9;

  // --- spray where they land, and hanging under the brink
  const at: number[] = [], rnd: number[] = [];
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const f of falls) for (let i = 0; i < 12; i++) {
    const long = f.y - f.to > 12, s = f.w * (r() - 0.5) * 1.2, o = long ? f.out * (0.3 + r()) : f.out;
    at.push(f.x + Math.sin(f.heading) * o + Math.cos(f.heading) * s, long ? f.y - 1.5 - r() * 12 : f.to, f.z + Math.cos(f.heading) * o - Math.sin(f.heading) * s, (long ? 2.4 : 0.9) * (warm ? 1.5 : 1) * (0.7 + r() * 0.6));
    rnd.push(r(), r());
  }
  const sg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  sg.index = pl.index; sg.setAttribute('position', pl.getAttribute('position')); sg.setAttribute('uv', pl.getAttribute('uv'));
  sg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); sg.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 2));
  sg.instanceCount = rnd.length / 2;
  const spray = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    ...over, uniforms: shared,
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec2 aR; varying vec2 vUv; varying float vA, vK; uniform float uTime;
      void main(){ vUv=uv; vK=aR.x; float t=fract(uTime*(0.22+0.2*aR.y)+aR.x); vA=smoothstep(0.,.2,t)*(1.-t);
        vec4 v=viewMatrix*vec4(aAt.xyz+vec3((aR.y-0.5)*t, aAt.w*(0.1+0.45*t), t*0.5),1.); v.xy+=position.xy*aAt.w*(0.55+0.9*t); gl_Position=projectionMatrix*v; }`,
    fragmentShader: WATER_HEAD + /* glsl */ `varying vec2 vUv; varying float vA, vK;
      void main(){ float r=length(vUv-0.5)*2.0, n=texture2D(uNoise,vUv*0.35+vK*7.0+vec2(0.,-uTime*0.03)).r;
        float soft=clamp((viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.1)/0.7,0.,1.), a=pow(max(0.,1.-r),1.4)*smoothstep(0.2,0.8,n)*vA*0.38*soft;
        gl_FragColor=vec4(uGleam*a,a*0.7); }`,
  }));
  spray.renderOrder = -8; spray.frustumCulled = false;
  return [sheet, spray];
}
