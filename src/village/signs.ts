import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { copies, roaming } from '../world/cards';
import { painted } from '../world/fx';
import { heightAt } from '../world/layout';
import { footOf, type Home, SIGN } from './plan';

const CELL = 256, COLS = 4;
const NEVER = 100000; // stands for: whenever the light comes past
const BOARD = 2.6; // how high the middle of the board is, which the light comes through

export interface Signs { mesh: THREE.Object3D | null; /** Only these homes show theirs. */ show(homes: readonly Home[]): void; /** `seconds` of the waking. */ at(seconds: number): void; /** 0 to 1: in daylight signs and beams are hardly seen. */ day(share: number): void; dispose(): void }

/**
 * Every home's own sign, thrown by the lamp onto the mist behind it, and the beam that carries it there, from the lamp and through the open way of the house.
 * A sign stands upright and faces the camera, so it can be read at a glance. It is light on mist and no picture: brightest where the beam
 * comes in, torn at the edges, with the mist drifting through. One draw call for all of it.
 */
export function buildSigns(pipe: Pipeline, lamp: THREE.Vector3, homes: readonly Home[], times: readonly [string, number][] = []): Signs {
  const marked = homes.filter((h) => h.mark), n = marked.length;
  if (!n) return { mesh: null, show() {}, at() {}, day() {}, dispose() {} };
  const at: number[] = [], own: number[] = [], from: number[] = [], opens: number[] = [], uNow = { value: -1 }, uDay = { value: 0 }, rows = Math.ceil(n / COLS), on = new Float32Array(n * 2);
  for (const beam of [1, 0]) marked.forEach((h, i) => { // beams first: signs lie over them
    const m = h.mark!, size = m.size ?? SIGN, [x, z] = footOf(h, lamp), d = Math.hypot(x - h.x, z - h.z) || 1, back = Math.max(0, d - 3.4) / d;
    at.push(x, heightAt(x, z) + 0.3, z, size);
    own.push(i % COLS, Math.floor(i / COLS), i * 2.7, beam);
    opens.push((times.find(([id]) => id === h.id)?.[1] ?? NEVER) + (beam ? 0 : 0.7), m.pale ? 1 : 0); // first the beam arrives, then the sign
    from.push(...(beam ? [lamp.x, lamp.y, lamp.z] : [h.x + (x - h.x) * back, heightAt(h.x, h.z) + BOARD, h.z + (z - h.z) * back]), m.power ?? 1);
  });
  const g = copies(new THREE.PlaneGeometry(1, 1), { aAt: [at, 4], aOwn: [own, 4], aFrom: [from, 4], aOpens: [opens, 2] }), shown = new THREE.InstancedBufferAttribute(on, 1);
  g.setAttribute('aOn', shown);
  const tSigns = { value: drawn(marked, rows) };
  const mesh = roaming(g, painted(pipe, /* glsl */ `attribute vec4 aAt, aOwn, aFrom; attribute float aOn; attribute vec2 aOpens; uniform float uNow, uDay; uniform vec4 uFront; uniform vec3 uHero; varying vec2 vQ, vIn; varying vec4 vK; varying float vA, vPale, vLow;
    void main(){ vPale=aOpens.y; vLow=smoothstep(0.60,0.15,viewMatrix[1][2]); // 1 for a camera that looks along the ground
      vQ=position.xy; vK=aOwn;
      float come=uFront.z-distance(aAt.xz,uFront.xy);
      vA=aOn*aFrom.w*mix(1.0,0.3,uDay)*(aOpens.x<${NEVER}.0?smoothstep(0.0,1.6,uNow-aOpens.x):smoothstep(0.5,7.0,come))*mix(0.35,1.0,smoothstep(1.5,5.0,distance(aAt.xz,uHero.xz)));
      // drawn flat to the camera, so it never leans, but with the depth of something that stands upright, so its house is never in front of it by mistake
      float some=vA>0.003?1.0:0.0;
      float size=aAt.w*mix(1.0,0.67,vLow); // seen from the ground it would be as big as its house
      vec2 q=vec2(position.x,position.y+0.42)*size*1.5*some, k=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      vec4 foot=projectionMatrix*viewMatrix*vec4(aAt.xyz,1.), board=projectionMatrix*viewMatrix*vec4(aFrom.xyz,1.);
      vec2 b=board.xy/board.w*foot.w/k, m=foot.xy/k+vec2(0.0,size*0.5), way=m-b; // the board and the middle of the sign, both in metres across the picture
      vIn=normalize(way+1e-4);
      if (aOwn.w>0.5) { // the beam: narrow at the lamp, as wide as the sign where it meets the mist
        float t=position.y+0.5; q=b+way*t*1.05+vec2(-vIn.y,vIn.x)*position.x*mix(0.7,size*0.9,t*t)*some;
        gl_Position=vec4(q*k,mix(board.z/board.w,foot.z/foot.w,t)*foot.w,foot.w);
      } else {
        vec4 stood=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(q.x,q.y*1.45,0.0),1.);
        gl_Position=vec4(foot.xy+q*k,stood.z/stood.w*foot.w,foot.w);
      } }`,
  /* glsl */ `varying vec2 vQ, vIn; varying vec4 vK; varying float vA, vPale, vLow; uniform sampler2D tSigns;
    void main(){
      vec2 drift=vec2(vK.z-uTime*0.010,uTime*0.016);
      if (vK.w>0.5) {
        float t=vQ.y+0.5, streak=texture2D(uNoise,vec2(vQ.x*0.30+vK.z,t*0.04-uTime*0.006)).g, puff=texture2D(uNoise,vQ*vec2(0.4,0.6)+drift).r;
        float a=smoothstep(0.03,0.16,t)*smoothstep(1.0,0.72,t)*mix(1.0,0.55,t)*smoothstep(0.5,0.05,abs(vQ.x))*(0.25+0.9*streak)*(0.55+0.7*puff)*vA*softDepth(0.8);
        gl_FragColor=vec4(mix(vec3(1.0,0.41,0.11),vec3(0.42,0.50,0.74),vPale)*a*0.52,a*0.10); return;
      }
      // the sign fills the middle two thirds, the mist it lies on reaches further
      float n1=texture2D(uNoise,vQ*vec2(0.22,0.40)+drift,2.0).r, n2=texture2D(uNoise,vQ*vec2(0.5,0.9)-drift*1.7,2.0).g, n3=texture2D(uNoise,vQ*2.9+drift*2.3).r;
      vec2 q=vQ*1.5+(vec2(n2,n3)-0.5)*0.022, c=clamp(q+0.5,0.004,0.996), s=texture2D(tSigns,vec2((vK.x+c.x)/${COLS}.0,1.0-(vK.y+1.0-c.y)/${rows}.0)).rg;
      float body=smoothstep(1.02,0.35,length(vQ)*2.0+(n1-0.5)*0.7)*smoothstep(0.5,0.36,max(abs(vQ.x),abs(vQ.y))), near=softDepth(0.25);
      // where the beam comes in it is bright, and it tires on the way across
      float reach=dot(q,vIn)+0.5, veil=smoothstep(0.22,0.62,n1*0.6+n2*0.4), full=mix(1.25,0.55,smoothstep(0.0,1.0,reach))*(0.72+0.40*veil);
      float edge=smoothstep(0.12+0.34*n3,0.80+0.20*n3,mix(s.r*0.70+s.g*0.50,s.g*1.1,vPale)); // the mist frays it; an uncut board throws only a soft patch, since a crisp square looks like a fault
      edge*=mix(1.0,smoothstep(0.62,0.20,length(q)+(n1-0.5)*0.5)*(0.35+0.9*veil),vPale); // moonlight hardly holds together
      edge*=mix(1.0,smoothstep(-0.42,-0.02,q.y+(n1-0.5)*0.35),vLow); // its foot is lost in the mist it stands on
      float lit=edge*full*vA*near, glow=s.g*(1.0-edge)*body*vA*near*0.30*(0.5+veil), mist=body*0.66*(0.75+0.35*n2)*vA*near;
      vec3 dark=vec3(0.060,0.066,0.125);
      gl_FragColor=vec4(dark*mist*(1.0-min(lit,1.0)*0.8)+mix(mix(vec3(1.0,0.28,0.05),vec3(1.14,0.44,0.10),clamp(lit,0.0,1.0)),vec3(0.42,0.50,0.74),vPale)*(lit*0.88+glow), mix(mist,0.92,clamp(lit,0.0,1.0)*0.66)); }`, { uFront: U.uFront, uHero: U.uHero, uNow, uDay, tSigns }));
  return {
    mesh,
    show(home) { marked.forEach((h, i) => { on[i] = on[n + i] = home.includes(h) ? 1 : 0; }); shown.needsUpdate = true; },
    at(seconds) { uNow.value = seconds; },
    day(share) { uDay.value = share; },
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
