import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { rng } from '../../world/layout';
import { ELDER, WATER } from './plan';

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

export const buildAir = (pipe: Pipeline): THREE.Object3D[] => [spring(pipe), spores(pipe)];
