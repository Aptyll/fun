import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { rng } from '../../world/layout';
import { ELDER, FALLS, WATER } from './plan';

/** The spring round the oldest tree: dark clear water with light moving on it. Drawn over the finished floor so depth can tint it. */
function spring(pipe: Pipeline): THREE.Mesh {
  const g = new THREE.CircleGeometry(ELDER.pool + 0.75, 64).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `varying vec3 vP; uniform sampler2D tDepth, tWorld, uNoise; uniform vec2 uRes, uNF; uniform float uTime;
      float viewZ(float d){ float n=uNF.x,f=uNF.y; return n*f/(f-d*(f-n)); }
      void main(){
        vec2 uv = gl_FragCoord.xy/uRes; float mine = viewZ(gl_FragCoord.z), deep = viewZ(texture2D(tDepth, uv).r) - mine;
        if (deep < 0.0) discard;
        vec2 c = vP.xz - vec2(${ELDER.x.toFixed(1)}, ${ELDER.z.toFixed(1)}); float rad = length(c);
        vec2 w = vec2(texture2D(uNoise, vP.xz*0.10 + vec2(uTime*0.010, 0.0), 2.5).r, texture2D(uNoise, vP.xz*0.10 - vec2(0.0, uTime*0.012), 2.5).g) - 0.5;
        vec2 bent = uv + w*0.030*min(1.0, deep);
        float d2 = viewZ(texture2D(tDepth, bent).r) - mine; if (d2 < 0.0) { bent = uv; d2 = deep; }
        float a = texture2D(uNoise, vP.xz*0.19 + w*0.4 + vec2(uTime*0.013, uTime*0.008), 2.5).r, b = texture2D(uNoise, vP.xz*0.23 - w*0.4 - vec2(uTime*0.011, -uTime*0.009), 2.5).g;
        float web = pow(1.0 - clamp(abs(a - b)*6.0, 0.0, 1.0), 4.0);
        vec3 bed = texture2D(tWorld, bent).rgb*exp(-d2*vec3(1.5, 0.28, 0.32));
        float heart = exp(-rad*rad*0.10);
        vec3 col = bed*(0.75 + 1.5*web) + vec3(0.02, 0.30, 0.29)*(1.0 - exp(-d2*0.8))*(0.35 + 1.3*heart) + vec3(0.10, 0.62, 0.55)*web*(0.05 + 0.30*heart);
        // rings spreading from the roots, and a bright lip where the water meets stone
        col += vec3(0.25, 0.75, 0.68)*0.16*pow(0.5 + 0.5*sin(rad*5.0 - uTime*0.9 + w.x*6.0), 14.0)*smoothstep(${ELDER.pool.toFixed(1)}, 1.2, rad);
        col += vec3(0.30, 0.90, 0.80)*smoothstep(0.20 + w.x*0.3, 0.0, deep)*(0.10 + 0.3*max(0.0, w.y + 0.2));
        gl_FragColor = vec4(col, smoothstep(0.0, 0.16, deep));
      }`,
  });
  const o = new THREE.Mesh(g, m);
  o.position.set(ELDER.x, WATER, ELDER.z);
  o.renderOrder = -1;
  return o;
}

/** Long falls of glowing water into the drop, breaking into spray as they go. */
function falls(pipe: Pipeline): THREE.Mesh {
  const pos: number[] = [], at: number[] = [], idx: number[] = [], N = 24, H = 46;
  FALLS.forEach(([x, y, z, w, turn], n) => {
    for (const layer of [0, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const t = i / N, out = Math.min(1, t * 4) * (1.1 + layer * 0.5), wide = w * (1 + t * 0.9) * (1 - layer * 0.25) * 0.5, drop = H * t * t;
        for (const s of [-1, 1]) {
          pos.push(x + Math.sin(turn) * out + Math.cos(turn) * s * wide, y - drop, z + Math.cos(turn) * out - Math.sin(turn) * s * wide);
          at.push((s + 1) / 2, drop, n * 1.7 + layer * 0.43, w);
        }
        if (i < N) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx);
  const o = new THREE.Mesh(g, additive(pipe, 'attribute vec4 aAt; varying vec4 vA; void main(){ vA=aAt; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', /* glsl */ `varying vec4 vA;
    void main(){
      float drop=vA.y, along=sqrt(drop+0.2)*1.1-uTime*1.1, torn=smoothstep(0.0,30.0,drop);
      float a=texture2D(uNoise,vec2(vA.x*vA.w*0.40+vA.z,along*0.17)).g, b=texture2D(uNoise,vec2(vA.x*vA.w*1.3+vA.z*2.0,along*0.33)).r;
      float streak=smoothstep(0.34+0.10*torn,0.78,a*0.6+b*0.45), side=smoothstep(0.0,0.16+0.15*torn,min(vA.x,1.0-vA.x)+(b-0.5)*0.12);
      float body=(0.16+streak*1.15+0.5*exp(-drop*1.2))*side*mix(1.0,0.25,torn)*smoothstep(44.0,22.0,drop);
      gl_FragColor=vec4(mix(vec3(0.05,0.42,0.50),vec3(0.55,1.05,1.0),streak)*body*0.6*smoothstep(0.0,0.5,drop)*softDepth(0.4),1.0);
    }`));
  o.renderOrder = -2;
  return o;
}

/** Spores let go from the floor and the deep, rising past the hero with the warm air. */
function spores(pipe: Pipeline): THREE.Mesh {
  const N = 420, r = rng(19), g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv'));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, () => r())), 4));
  g.instanceCount = N;
  const o = new THREE.Mesh(g, additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying vec3 vC; uniform float uTime; uniform vec3 uHero;
    void main(){ vUv=uv; vec3 B=vec3(40.,16.,32.); float t=uTime; vec3 p=aR.xyz*B+vec3(sin(t*.23+aR.w*40.)*.9, t*(.16+aR.w*.30), cos(t*.19+aR.x*40.)*.9);
      vec3 o=vec3(uHero.x-20.,-9.,uHero.z-18.); p=mod(p-o,B)+o; float h=(p.y+9.)/16.;
      vC=mix(vec3(.25,1.,.85), vec3(1.,.62,.22), step(.84,aR.w))*smoothstep(0.,.15,h)*smoothstep(1.,.7,h)*(.45+.55*sin(t*(.7+aR.y)+aR.z*50.));
      vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(.05+.10*aR.z*aR.z*aR.w); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying vec3 vC; void main(){ float r=length(vUv-.5)*2.; gl_FragColor=vec4(max(vC,0.)*(pow(max(0.,1.-r),2.)*1.3+smoothstep(.35,.1,r)*1.6)*softDepth(.2),1.); }`, { uHero: U.uHero }));
  o.frustumCulled = false;
  return o;
}

export const buildAir = (pipe: Pipeline): THREE.Object3D[] => [spring(pipe), falls(pipe), spores(pipe)];
