import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { rng } from '../world/layout';

const DROPS = 1100, SPLASHES = 420;

/** Falling streaks and the rings they leave on the ground. Both stay around the hero, and cost nothing while it is dry. */
export function buildRain(pipe: Pipeline): THREE.Group {
  const root = new THREE.Group(), r = rng(606), quad = new THREE.PlaneGeometry(1, 1);
  const field = (n: number, vert: string, frag: string) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); g.instanceCount = n;
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => r())), 4));
    const m = new THREE.Mesh(g, additive(pipe, `attribute vec4 aR; varying vec2 vQ; varying float vK; uniform float uTime, uRain; uniform vec2 uWind; uniform vec3 uHero;\n${vert}`,
      `varying vec2 vQ; varying float vK; uniform vec3 uAirlit;\n${frag}`,
      { uRain: U.uRain, uWind: U.uWind, uHero: U.uHero, uAirlit: U.uAirlit, uGroundMap: U.uGroundMap, uGroundRect: U.uGroundRect }));
    m.frustumCulled = false;
    root.add(m);
  };
  // each drop has its own share of the storm, so rain thickens drop by drop instead of fading in
  field(DROPS, /* glsl */ `void main(){ vQ=position.xy*2.0; vec3 B=vec3(34.,15.,30.); float v=17.0+aR.w*6.0;
      vec3 fall=normalize(vec3(-0.10-0.16*uWind.x, -1.0, 0.05+0.06*uWind.x));
      vec3 p=aR.xyz*B; p.y-=uTime*v; vec3 o=vec3(uHero.x,-1.0,uHero.z+3.0)-B*vec3(0.5,0.,0.5);
      p.y=mod(p.y-o.y,B.y)+o.y; p.xz=mod(p.xz+fall.xz/fall.y*(p.y)-o.xz,B.xz)+o.xz;
      vK=step(fract(aR.w*7.31+aR.x), uRain)*(0.5+0.5*aR.w);
      vec4 a=viewMatrix*vec4(p,1.), d=viewMatrix*vec4(fall,0.); vec2 n=normalize(vec2(-d.y,d.x));
      a.xyz+=d.xyz*position.y*(0.55+0.5*aR.w); a.xy+=n*position.x*0.022; gl_Position=projectionMatrix*a; if(vK<=0.0) gl_Position=vec4(2.,2.,2.,1.); }`,
    /* glsl */ `void main(){ float a=(1.0-abs(vQ.x))*smoothstep(1.0,0.2,abs(vQ.y)); gl_FragColor=vec4((uAirlit*vec3(0.34,0.38,0.48)+vec3(0.035,0.045,0.07))*a*vK*0.75*softDepth(0.3),1.0); }`);
  field(SPLASHES, /* glsl */ `uniform sampler2D uGroundMap; uniform vec4 uGroundRect;
    void main(){ vQ=position.xy*2.0; float life=0.32+aR.z*0.2, c=uTime/life+aR.w*40.0, n=floor(c); vK=fract(c);
      vec2 h=fract(sin(vec2(dot(vec2(n,aR.x*91.7),vec2(12.9898,78.233)),dot(vec2(n,aR.y*57.3),vec2(39.346,11.135))))*43758.5453);
      vec2 B=vec2(26.,22.), xz=uHero.xz+(h-0.5)*B; float y=texture2D(uGroundMap,(xz-uGroundRect.xy)*uGroundRect.zw).a*4.0-2.0;
      vec3 p=vec3(xz.x,y+0.14,xz.y)+vec3(position.x,0.,-position.y)*(0.05+0.24*sqrt(vK));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(fract(aR.x*13.7+aR.y)>uRain) gl_Position=vec4(2.,2.,2.,1.); }`,
    // a ring only shows where there is ground right under it, never out over the drop
    /* glsl */ `void main(){ float l=length(vQ), z=viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z);
      float a=smoothstep(0.28,0.0,abs(l-0.72))*(1.0-vK)*step(-0.02,z)*smoothstep(0.7,0.3,z);
      gl_FragColor=vec4((uAirlit*vec3(0.34,0.38,0.48)+vec3(0.05,0.06,0.10))*a*0.8,1.0); }`);
  return root;
}
