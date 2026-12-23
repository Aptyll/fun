import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { rng } from '../../world/layout';
import { POOL } from './plan';
import { WIND } from './sand';

/** Clear shallow water: bends what lies under it, turns turquoise with depth, and carries sky, sparkle and a wet edge. */
function water(pipe: Pipeline): THREE.Mesh {
  const g = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uSunDir: U.uSunDir, uAirlit: U.uAirlit },
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 vP, vV; varying vec2 vL; void main(){ vL = position.xz; vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vec4 v = viewMatrix*w; vV = v.xyz; gl_Position = projectionMatrix*v; }',
    fragmentShader: /* glsl */ `varying vec3 vP, vV; varying vec2 vL; uniform sampler2D tDepth, tWorld, uNoise; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uSunDir, uAirlit;
      float lin(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNF.x*uNF.y/(uNF.y - d*(uNF.y-uNF.x)); }
      float wave(vec2 p){ return texture2D(uNoise, p*0.13 + vec2(uTime*0.012, uTime*0.007)).r + 0.6*texture2D(uNoise, p*0.31 - vec2(uTime*0.016, -uTime*0.011)).g; }
      void main(){
        vec2 uv = gl_FragCoord.xy/uRes; float here = -vV.z, thick = lin(uv) - here;
        if (thick < 0.0 || length(vL) > 0.80) discard;
        const float E = 0.12; float h = wave(vP.xz);
        vec3 n = normalize(vec3(h - wave(vP.xz + vec2(E,0.)), 0.55, h - wave(vP.xz + vec2(0.,E))));
        vec2 ruv = uv + n.xz*0.035*min(1.0, thick*1.5);
        float t2 = lin(ruv) - here; if (t2 < 0.0) { ruv = uv; t2 = thick; }
        vec3 V = normalize(cameraPosition - vP);
        float deep = 1.0 - exp(-t2*1.25);
        // sunlight gathered into bright lines on the bed
        vec2 q = vP.xz - V.xz/V.y*t2*0.7; float c1 = texture2D(uNoise, q*0.22 + uTime*0.010).g, c2 = texture2D(uNoise, q*0.19 - uTime*0.012).r;
        float net = pow(1.0 - min(1.0, abs(c1-c2)*7.0), 4.0)*(1.0-deep);
        vec3 bed = texture2D(tWorld, ruv).rgb*mix(vec3(1.0), vec3(0.20, 0.86, 0.84), deep) + vec3(0.9, 1.0, 0.7)*net*0.22;
        vec3 col = mix(bed, vec3(0.02, 0.34, 0.36), deep*0.70)*(0.86 + 0.30*texture2D(uNoise, vP.xz*0.045 + uTime*0.002).r);
        float fres = 0.03 + 0.97*pow(1.0 - max(0.0, dot(n, V)), 5.0);
        vec3 R = reflect(-V, n);
        col = mix(col, vec3(0.62, 0.66, 0.86)*(0.7 + 0.5*R.y), min(1.0, fres*2.2));
        float sp = max(0.0, dot(R, uSunDir)); col += vec3(1.0, 0.82, 0.55)*(pow(sp, 160.0)*9.0 + pow(sp, 20.0)*0.22);
        float foam = smoothstep(0.16, 0.0, thick - 0.05*texture2D(uNoise, vP.xz*0.6 + uTime*0.01).r);
        col = mix(col, vec3(0.95, 0.88, 0.72), foam*0.10);
        gl_FragColor = vec4(col*uAirlit, smoothstep(0.0, 0.16, thick));
      }`,
  });
  const o = new THREE.Mesh(g, m);
  o.position.set(POOL.x, POOL.level, POOL.z);
  o.scale.set(POOL.rx * 1.7, 1, POOL.rz * 1.7);
  o.renderOrder = -1;
  return o;
}

/** Sand on the wind: grains that skim the dunes in gusts, and long soft veils that catch the light. */
function blowing(pipe: Pipeline): THREE.Mesh[] {
  const N = 520, r = rng(12), pl = new THREE.PlaneGeometry(1, 1), make = (n: number) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv'));
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => r())), 4));
    g.instanceCount = n;
    return g;
  };
  const wind = `vec3 w = vec3(${WIND[0].toFixed(2)}, 0.0, ${WIND[1].toFixed(2)});`;
  const grain = additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; uniform float uTime; uniform vec3 uHero; uniform sampler2D uNoise;
    void main(){ vUv = uv; ${wind} vec3 B = vec3(36., 1., 30.); float t = uTime*(5.0 + 3.0*aR.w);
      vec3 p = aR.xyz*B + w*t; vec3 o = vec3(uHero.x, 0., uHero.z) - B*vec3(.5, 0., .5); p.xz = mod(p.xz-o.xz, B.xz) + o.xz;
      p.y = uHero.y - 0.1 + aR.y*aR.y*2.4 + 0.12*sin(uTime*3.0 + aR.x*40.0);
      float gust = smoothstep(0.46, 0.72, textureLod(uNoise, p.xz*0.016 - w.xz*uTime*0.045, 0.0).r); vA = gust*(0.4 + 0.6*aR.z);
      vec3 V = normalize(cameraPosition - p), s = normalize(cross(w, V));
      p += w*position.x*(0.16 + 0.34*aR.w) + s*position.y*0.022; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
  /* glsl */ `varying vec2 vUv; varying float vA; void main(){ float x = 1.0 - abs(vUv.x*2.0-1.0), y = 1.0 - abs(vUv.y*2.0-1.0); gl_FragColor = vec4(vec3(1.0, 0.70, 0.38)*vA*x*y*0.85*softDepth(0.15), 1.0); }`, { uHero: U.uHero });
  const veil = additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; varying vec2 vQ; uniform float uTime; uniform vec3 uHero;
    void main(){ vUv = uv; ${wind} vec3 B = vec3(44., 1., 34.); vec3 p = aR.xyz*B + w*uTime*(2.2 + aR.w); vec3 o = vec3(uHero.x, 0., uHero.z) - B*vec3(.5, 0., .5); p.xz = mod(p.xz-o.xz, B.xz) + o.xz;
      vec2 e = abs(p.xz - uHero.xz)/(B.xz*0.5); vA = (1.0 - smoothstep(0.7, 1.0, max(e.x, e.y)))*(0.4 + 0.6*sin(uTime*0.35 + aR.z*20.0)); vQ = aR.xz*9.0;
      p.y = uHero.y + 0.35 + aR.y*0.5; vec3 s = vec3(-w.z, 0.55, w.x); p += w*position.x*(7.0 + 5.0*aR.w) + s*position.y*(1.1 + aR.z); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
  /* glsl */ `varying vec2 vUv; varying float vA; varying vec2 vQ; void main(){ vec2 c = vUv*2.0-1.0; float f = (1.0-c.x*c.x)*(1.0-c.y*c.y);
      float n = texture2D(uNoise, vec2(vUv.x*0.45 - uTime*0.10, vUv.y*0.30) + vQ).g*0.6 + texture2D(uNoise, vec2(vUv.x*1.3 - uTime*0.22, vUv.y*0.9) + vQ).r*0.4;
      gl_FragColor = vec4(vec3(1.0, 0.66, 0.36)*f*f*smoothstep(0.42, 0.78, n)*max(vA, 0.0)*0.20*softDepth(0.7), 1.0); }`, { uHero: U.uHero });
  return [[make(N), grain], [make(16), veil]].map(([g, m]) => { const o = new THREE.Mesh(g as THREE.BufferGeometry, m as THREE.Material); o.frustumCulled = false; return o; });
}

export const buildAir = (pipe: Pipeline) => [water(pipe), ...blowing(pipe)];
