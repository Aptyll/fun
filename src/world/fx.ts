import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { LAMPS, lampHead } from './props';
import { heightAt, rng, TELEPORTER } from './layout';

const HEAD = /* glsl */ `
uniform sampler2D tDepth; uniform vec2 uRes, uNF; uniform float uTime; uniform sampler2D uNoise;
float viewZ(float d){ float n=uNF.x,f=uNF.y; return n*f/(f-d*(f-n)); }
/** 0 when hidden by the world, easing to 1 so sprites never cut hard into geometry. */
float softDepth(float fade){
  float s = viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r), m = viewZ(gl_FragCoord.z);
  return clamp((s-m)/fade, 0.0, 1.0);
}`;

export function additive(pipe: Pipeline, vert: string, frag: string, extra: Record<string, THREE.IUniform> = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, ...extra },
    vertexShader: vert, fragmentShader: HEAD + frag,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  });
}

const UVV = /* glsl */ `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;

/** Glow and particle layer, drawn after the mist so light shines through it. */
export function buildFx(pipe: Pipeline): THREE.Scene {
  const fx = new THREE.Scene(), r = rng(42);
  const [tx, tz] = TELEPORTER, ty = heightAt(tx, tz) + 0.12;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.frustumCulled = false;
    fx.add(o);
    return o;
  };

  // light curtains: three nested open cylinders of falling streaks
  for (const [rad, h, k, sp] of [[1.62, 5.2, 0.55, 0.5], [1.05, 7.4, 0.7, 0.8], [0.45, 9.5, 1.0, 1.3]] as const) {
    const g = new THREE.CylinderGeometry(rad * 1.04, rad, h, 48, 1, true);
    g.translate(0, h / 2, 0);
    add(g, additive(pipe, UVV, /* glsl */ `varying vec2 vUv; varying vec3 vP; uniform float uK,uSp;
      void main(){
        float a = vUv.x*48.0;
        float s1 = texture2D(uNoise, vec2(vUv.x*3.0+uK, vUv.y*0.05 - uTime*0.035*uSp)).g;
        float s2 = texture2D(uNoise, vec2(vUv.x*9.0, vUv.y*0.09 - uTime*0.09*uSp + uK)).r;
        float streak = pow(smoothstep(0.42,0.95,s1),1.6)*1.5 + pow(smoothstep(0.5,1.0,s2),2.0)*2.4;
        float fine = 0.5+0.5*sin(a*6.2831*0.5);
        float fall = pow(1.0-vUv.y, 2.2) * smoothstep(0.0,0.02,vUv.y);
        float base = exp(-vUv.y*16.0)*0.9;
        vec3 c = mix(vec3(0.30,0.34,1.0), vec3(0.36,0.75,1.0), pow(1.0-vUv.y,3.0));
        gl_FragColor = vec4(c*(streak*fall*(0.7+0.3*fine) + base)*uK*0.62*softDepth(0.25), 1.0);
      }`, { uK: { value: k }, uSp: { value: sp } }), tx, ty + 0.3, tz);
  }

  // floor sigils: counter-rotating arcs, ticks and a hot core
  const disc = new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2);
  const sigil = additive(pipe, UVV, /* glsl */ `varying vec2 vUv; varying vec3 vP;
    float ring(float r,float c,float w){ return smoothstep(w,0.0,abs(r-c)); }
    float arcs(float a,float n,float duty,float sp){ return step(fract(a/6.28318*n + uTime*sp), duty); }
    void main(){
      vec2 p=(vUv-0.5)*6.4; float r=length(p), a=atan(p.y,p.x);
      float v = ring(r,1.98,0.03)*arcs(a,3.0,0.72,0.05) + ring(r,1.84,0.02) *0.5+ ring(r,1.50,0.05)*arcs(a,6.0,0.55,-0.08)
              + smoothstep(0.06,0.0,abs(r-1.68))*arcs(a,60.0,0.35,0.012)*0.8 + ring(r,1.2,0.02) + ring(r,0.93,0.05)*arcs(a,4.0,0.8,0.14);
      float wave = fract(uTime*0.42); v += ring(r, 0.4+wave*1.7, 0.10)*(1.0-wave)*0.9;
      float core = exp(-r*r*9.0)*1.3 + exp(-r*r*1.2)*0.20;
      vec3 c = vec3(0.30,0.55,1.0)*v*1.15 + mix(vec3(0.22,0.42,1.0), vec3(0.62,0.92,1.0), exp(-r*2.0))*core;
      gl_FragColor = vec4(c*(0.92+0.08*sin(uTime*3.1))*softDepth(0.12)*smoothstep(3.2,2.4,r), 1.0);
    }`);
  add(disc, sigil, tx, ty + 0.58, tz);
  add(disc, additive(pipe, UVV, /* glsl */ `varying vec2 vUv; varying vec3 vP;
    void main(){ vec2 p=(vUv-0.5)*6.4; float r=length(p), a=atan(p.y,p.x);
      float v = smoothstep(0.022,0.0,abs(r-1.5))*step(fract(a/6.28318*5.0-uTime*0.06),0.6) + smoothstep(0.012,0.0,abs(r-1.62))*0.6;
      gl_FragColor = vec4(vec3(0.34,0.48,1.0)*v*1.3*softDepth(0.1),1.0); }`), tx, ty + 1.45, tz);

  // square motes climbing the beam
  const N = 90, q = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  q.index = pl.index; q.setAttribute('position', pl.getAttribute('position')); q.setAttribute('uv', pl.getAttribute('uv'));
  q.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, () => r())), 4));
  q.instanceCount = N;
  add(q, additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; uniform float uTime;
    void main(){ vUv=uv; float t=fract(aR.x + uTime*(0.05+aR.y*0.10)); float a=aR.z*6.283+uTime*0.25*(aR.y-0.3); float rad=0.6+aR.w*1.7;
      vec3 c=(modelMatrix*vec4(cos(a)*rad, t*5.4, sin(a)*rad, 1.)).xyz; vA=smoothstep(0.,.1,t)*(1.-t)*(0.6+0.4*sin(uTime*6.0+aR.z*40.0));
      vec4 v=viewMatrix*vec4(c,1.); float s=0.035+0.10*aR.w*aR.w*aR.x; v.xy+=position.xy*s*vec2(1.0,1.0+step(0.8,aR.y)*5.0); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; void main(){ gl_FragColor=vec4(vec3(0.55,0.80,1.0)*vA*3.4*softDepth(0.1),1.0); }`), tx, ty + 0.4, tz);

  // lamp halos
  for (const l of LAMPS) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv')); g.instanceCount = 1;
    const p = lampHead(l);
    add(g, additive(pipe, /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xyz+=normalize(-v.xyz)*0.5; v.xy+=position.xy*2.8; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vUv; void main(){ float r=length(vUv-0.5)*2.0; float f=0.92+0.08*sin(uTime*9.0+sin(uTime*5.3)*2.0);
        gl_FragColor=vec4(vec3(1.0,0.46,0.14)*(exp(-r*r*18.0)*0.9+pow(max(0.,1.-r),2.5)*0.20)*f*softDepth(0.3),1.0); }`), p.x, p.y, p.z);
  }

  // sun motes and pollen drifting over the clearing, recycled around the view
  const MN = 260, mg = new THREE.InstancedBufferGeometry();
  mg.index = pl.index; mg.setAttribute('position', pl.getAttribute('position')); mg.setAttribute('uv', pl.getAttribute('uv'));
  mg.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: MN * 4 }, () => r())), 4));
  mg.instanceCount = MN;
  add(mg, additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; uniform float uTime; uniform vec3 uHero;
    void main(){ vUv=uv; vec3 B=vec3(34.,7.,26.); vec3 p=aR.xyz*B+vec3(-uTime*0.35,uTime*0.07*(aR.w-0.3),uTime*0.13)+0.5*sin(uTime*0.4+aR.wxy*20.);
      vec3 o=vec3(uHero.x,0.,uHero.z)-B*vec3(0.5,0.,0.5); p=mod(p-o,B)+o; p.y+=0.2; vA=0.35+0.65*sin(uTime*(0.6+aR.x)+aR.w*50.);
      vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(0.03+0.05*aR.w*aR.w); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; void main(){ float r=length(vUv-0.5)*2.; gl_FragColor=vec4(vec3(1.0,0.66,0.34)*max(vA,0.)*pow(max(0.,1.-r),2.)*1.1*softDepth(0.2),1.0); }`, { uHero: U.uHero }), 0, 0, 0);

  // slanted sun shafts
  const sun = U.uSunDir.value;
  for (const [x, z, w, k] of [[-10, -7.5, 3.2, 1], [-3.4, -4.8, 2.2, 0.8], [-14, 5, 3.0, 0.7], [1.6, 5.4, 2.4, 0.6], [-24, 2, 4, 1], [-31, -3, 3.4, 0.9], [-37, 6, 3, 0.8], [-44, 2, 3.6, 0.9]]) {
    const g = new THREE.PlaneGeometry(w, 15, 1, 1);
    const up = sun.clone().normalize(), side = new THREE.Vector3(1, 0, 0.25).cross(up).cross(up).normalize();
    const m = new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up).normalize());
    g.translate(0, 6.6, 0).applyMatrix4(m);
    add(g, additive(pipe, UVV, /* glsl */ `varying vec2 vUv; varying vec3 vP; uniform float uK;
      void main(){ float n=texture2D(uNoise, vec2(vUv.x*0.35+uK*3.0+uTime*0.004, uTime*0.006)).r;
        float a=smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x)*smoothstep(0.0,0.22,vUv.y)*pow(1.0-vUv.y,1.3);
        gl_FragColor=vec4(vec3(1.0,0.55,0.26)*a*(0.2+n)*0.11*uK*softDepth(1.5),1.0); }`, { uK: { value: k } }), x, heightAt(x, z), z);
  }
  return fx;
}

/** Loose leaves tumbling across the view, lit like the rest of the opaque world. */
export function buildFallingLeaves(): THREE.Mesh {
  const r = rng(8), N = 150, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, -0.2, 0.12, 0.45, 1, 0, 0, -0.2, 0.12, -0.45], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, () => r())), 4));
  g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uHero: U.uHero, uSunDir: U.uSunDir },
    vertexShader: /* glsl */ `attribute vec4 aR; uniform float uTime; uniform vec3 uHero, uSunDir; varying vec3 vC;
      mat3 rot(vec3 a){ vec3 s=sin(a),c=cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
      void main(){ vec3 B=vec3(36.,9.,28.); float t=uTime;
        vec3 p=aR.xyz*B+vec3(-t*(0.7+aR.w*0.6),-t*(0.45+aR.x*0.3),t*0.35); p.x+=sin(t*1.1+aR.w*30.)*0.5; p.z+=cos(t*0.9+aR.y*30.)*0.4;
        vec3 o=vec3(uHero.x,0.,uHero.z)-B*vec3(.5,0.,.5); p=mod(p-o,B)+o;
        mat3 R=rot(vec3(t*(1.+aR.x*2.)+aR.y*9.,aR.z*6.+t*.7,t*(.6+aR.w)+aR.x*9.)); vec3 q=R*(position*(0.10+0.07*aR.w)); vec3 n=R*vec3(0.,1.,0.);
        float l=abs(dot(n,uSunDir)); vC=mix(vec3(0.55,0.10,0.02),vec3(1.0,0.42,0.09),aR.x)*(0.3+1.5*l);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}
