import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { copies, roaming } from '../world/cards';
import { painted } from '../world/fx';
import { heightAt } from '../world/layout';
import { footOf, type Home, SIGN } from './plan';

const CELL = 256, COLS = 4;

export interface Signs { mesh: THREE.Object3D | null; /** Only these homes show theirs. */ show(homes: readonly Home[]): void; dispose(): void }

/** Every home's own sign, thrown by the lamp onto the mist behind it. It stands upright and faces the camera, so it can be read at a glance. One draw call. */
export function buildSigns(pipe: Pipeline, lamp: THREE.Vector3, homes: readonly Home[]): Signs {
  const marked = homes.filter((h) => h.mark), n = marked.length;
  if (!n) return { mesh: null, show() {}, dispose() {} };
  const at: number[] = [], own: number[] = [], rows = Math.ceil(n / COLS), on = new Float32Array(n);
  marked.forEach((h, i) => {
    const m = h.mark!, size = m.size ?? SIGN, [x, z] = footOf(h, lamp);
    at.push(x, heightAt(x, z) + 0.3, z, size);
    own.push(i % COLS, Math.floor(i / COLS), i * 2.7);
  });
  const g = copies(new THREE.PlaneGeometry(1, 1), { aAt: [at, 4], aOwn: [own, 3] }), shown = new THREE.InstancedBufferAttribute(on, 1);
  g.setAttribute('aOn', shown);
  const tSigns = { value: drawn(marked, rows) };
  const mesh = roaming(g, painted(pipe, /* glsl */ `attribute vec4 aAt; attribute vec3 aOwn; attribute float aOn; uniform vec4 uFront; uniform vec3 uHero; varying vec2 vQ; varying vec3 vK; varying float vA;
    void main(){ vQ=position.xy; vK=aOwn; 
      vA=aOn*smoothstep(0.5,5.0,uFront.z-distance(aAt.xz,uFront.xy))*mix(0.35,1.0,smoothstep(1.5,5.0,distance(aAt.xz,uHero.xz)));
      // drawn flat to the camera, so it never leans, but with the depth of something that stands upright, so its house is never in front of it by mistake
      vec2 q=vec2(position.x,position.y+0.42)*aAt.w*1.5*(vA>0.003?1.0:0.0);
      vec4 foot=projectionMatrix*viewMatrix*vec4(aAt.xyz,1.), stood=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(q.x,q.y*1.45,0.0),1.);
      gl_Position=vec4(foot.xy+q*vec2(projectionMatrix[0][0],projectionMatrix[1][1]),stood.z/stood.w*foot.w,foot.w); }`,
  /* glsl */ `varying vec2 vQ; varying vec3 vK; varying float vA; uniform sampler2D tSigns;
    void main(){
      // the sign fills the middle two thirds, the mist it lies on reaches further
      vec2 q=vQ*1.5, drift=vec2(vK.z,uTime*0.012);
      float n1=texture2D(uNoise,vQ*0.5+drift).r, n2=texture2D(uNoise,vQ*1.3-drift*1.7).g;
      vec2 c=clamp(q+0.5,0.004,0.996), s=texture2D(tSigns,vec2((vK.x+c.x)/${COLS}.0,1.0-(vK.y+1.0-c.y)/${rows}.0)).rg;
      float body=smoothstep(1.02,0.35,length(vQ*vec2(2.0,2.0))+(n1-0.5)*0.7);
      float near=softDepth(0.25), mist=body*0.74*(0.8+0.2*n2)*vA*near, up=vQ.y*1.5+0.5, lit=s.r*vA*near*(0.62+0.62*n1)*(1.0-0.30*smoothstep(0.35,1.0,up));
      float glow=s.g*(1.0-s.r)*body*vA*near*0.42;
      vec3 dark=vec3(0.055,0.060,0.115);
      gl_FragColor=vec4(dark*mist*(1.0-lit)+mix(vec3(1.10,0.42,0.09),vec3(1.0,0.27,0.05),smoothstep(0.1,0.95,up))*(lit*1.12+glow), mix(mist,1.0,lit*0.92)); }`, { uFront: U.uFront, uHero: U.uHero, tSigns }));
  return {
    mesh,
    show(home) { marked.forEach((h, i) => { on[i] = home.includes(h) ? 1 : 0; }); shown.needsUpdate = true; },
    dispose() { tSigns.value.dispose(); },
  };
}

/** All signs side by side: red with a crisp edge, green blurred for the glow around them. */
function drawn(homes: readonly Home[], rows: number): THREE.Texture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = CELL * COLS; canvas.height = CELL * rows;
  g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'lighter';
  homes.forEach((h, i) => {
    const shape = new Path2D(h.mark!.shape), x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL;
    g.save();
    g.beginPath(); g.rect(x, y, CELL, CELL); g.clip();
    g.translate(x, y); g.scale(CELL / 100, CELL / 100);
    g.fillStyle = '#f00'; g.fill(shape, 'evenodd');
    g.fillStyle = 'rgb(0,8,0)';
    for (let k = 0; k < 32; k++) { const a = k * 2.4, r = Math.sqrt((k + 0.5) / 32) * 9; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.fill(shape, 'evenodd'); g.restore(); }
    g.restore();
  });
  const t = new THREE.CanvasTexture(canvas);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
