import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { copies, roaming } from '../world/cards';
import { painted } from '../world/fx';
import { heightAt } from '../world/layout';
import { footOf, type Home, SIGN } from './plan';

const CELL = 256, COLS = 4;
const NEVER = 100000; // stands for: whenever the light comes past
const LAID = 1.2; // how much further out a sign lies than it would stand
const BOARD = 2.6; // how high the middle of the board is, which the light comes through

export interface Signs { mesh: THREE.Object3D | null; /** Only these homes show theirs. */ show(homes: readonly Home[]): void; /** `seconds` of the waking. */ at(seconds: number): void; /** 0 to 1: by day there are no signs or beams, they come with the evening. */ day(share: number): void; dispose(): void }

/**
 * Every home's own sign, thrown by the lamp onto the mist behind it, and the beam that carries it there, from the lamp and through the open way of the house.
 * A sign stands upright and faces the camera, so it can be read at a glance. It is light on mist and no picture: brightest where the beam
 * comes in, torn at the edges, with the mist drifting through. Where it would fall between its house and the camera there is no mist behind it,
 * only the house, so there it lies on the ground, like light on a road. A scene that looks from another side sees all of them upright. One draw call for all of it.
 */
export function buildSigns(pipe: Pipeline, lamp: THREE.Vector3, homes: readonly Home[], times: readonly [string, number][] = []): Signs {
  const marked = homes.filter((h) => h.mark), n = marked.length;
  if (!n) return { mesh: null, show() {}, at() {}, day() {}, dispose() {} };
  const at: number[] = [], own: number[] = [], from: number[] = [], opens: number[] = [], ground: number[] = [], uNow = { value: -1 }, uDay = { value: 0 }, rows = Math.ceil(n / COLS), on = new Float32Array(n * 2);
  for (const beam of [1, 0]) marked.forEach((h, i) => { // beams first: signs lie over them
    const m = h.mark!, size = m.size ?? SIGN, foot = footOf(h, lamp), long = Math.hypot(foot[0] - h.x, foot[1] - h.z) || 1, lies = (foot[1] - h.z) / long > 0.35, out = lies ? 1 + LAID / long : 1;
    const x = h.x + (foot[0] - h.x) * out, z = h.z + (foot[1] - h.z) * out, d = long * out, back = Math.max(0, long - 3.4) / d, slope = (dx: number, dz: number) => (heightAt(x + dx, z + dz) - heightAt(x - dx, z - dz)) / 4;
    at.push(x, heightAt(x, z) + (lies ? 0.12 : 0.3), z, size);
    ground.push(lies ? 1 : 0, slope(2, 0), slope(0, 2));
    own.push(i % COLS, Math.floor(i / COLS), i * 2.7, beam);
    opens.push((times.find(([id]) => id === h.id)?.[1] ?? NEVER) + (beam ? 0 : 0.7), m.pale ? 1 : 0); // first the beam arrives, then the sign
    from.push(...(beam ? [lamp.x, lamp.y, lamp.z] : [h.x + (x - h.x) * back, heightAt(h.x, h.z) + BOARD, h.z + (z - h.z) * back]), m.power ?? 1);
  });
  const g = copies(new THREE.PlaneGeometry(1, 1), { aAt: [at, 4], aOwn: [own, 4], aFrom: [from, 4], aOpens: [opens, 2], aGround: [ground, 3] }), shown = new THREE.InstancedBufferAttribute(on, 1);
  g.setAttribute('aOn', shown);
  const tSigns = { value: drawn(marked, rows) };
  const mesh = roaming(g, painted(pipe, /* glsl */ `attribute vec4 aAt, aOwn, aFrom; attribute float aOn; attribute vec2 aOpens; attribute vec3 aGround; uniform float uNow, uDay; uniform vec4 uFront; uniform vec3 uHero; varying vec2 vQ, vIn; varying vec4 vK; varying float vA, vPale, vLow, vLies; varying vec4 vCome; // for a sign seen from the side: whether it is one, how far it has grown, and where its board is, counted in signs
    void main(){ vPale=aOpens.y; vLies=aGround.x*step(0.7,viewMatrix[0][0]); vCome=vec4(aGround.x-vLies,smoothstep(0.0,1.5,uNow-aOpens.x),0.0,0.0); vLow=smoothstep(0.60,0.15,viewMatrix[1][2]); // 1 for a camera that looks along the ground
      vQ=position.xy*(1.0+0.7*vCome.x*(1.0-aOwn.w)); vK=aOwn;
      float come=uFront.z-distance(aAt.xz,uFront.xy);
      vA=aOn*aFrom.w*(1.0-uDay)*(aOpens.x<${NEVER}.0?smoothstep(0.0,1.6,uNow-aOpens.x):smoothstep(0.5,7.0,come))*mix(0.35,1.0,smoothstep(1.5,5.0,distance(aAt.xz,uHero.xz)));
      // drawn flat to the camera, so it never leans, but with the depth of something that stands upright, so its house is never in front of it by mistake
      float some=vA>0.003?1.0:0.0;
      float size=aAt.w*mix(1.0,0.67,vLow); // seen from the ground it would be as big as its house
      vec2 q=vec2(vQ.x,vQ.y+0.42)*size*1.5*some, k=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      vec4 foot=projectionMatrix*viewMatrix*vec4(aAt.xyz,1.), board=projectionMatrix*viewMatrix*vec4(aFrom.xyz,1.);
      vec2 b=board.xy/board.w*foot.w/k, m=foot.xy/k+vec2(0.0,size*0.5*(1.0-vLies)), way=m-b; // the board and the middle of the sign, both in metres across the picture
      vIn=normalize(way+1e-4); vCome.zw=(b-foot.xy/k)/size-vec2(0.0,0.63);
      if (aOwn.w>0.5) { // the beam: narrow at the lamp, as wide as the sign where it meets the mist
        float t=position.y+0.5; vec4 over=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(0.0,2.4*vLies,0.0),1.); q=b+way*t*mix(1.05,1.22,vLies)+vec2(-vIn.y,vIn.x)*position.x*mix(0.7,size*0.9,t*t)*some;
        gl_Position=vec4(q*k,mix(board.z/board.w,over.z/over.w,t)*foot.w,foot.w);
      } else if (vLies>0.5) {
        vec2 l=vec2(position.x,-position.y*1.12)*size*1.5*some; // its top points away from the camera, so it reads the right way up
        gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(l.x,dot(l,aGround.yz),l.y),1.);
      } else {
        vec4 stood=projectionMatrix*viewMatrix*vec4(aAt.xyz+vec3(q.x,q.y*1.45,0.0),1.);
        gl_Position=vec4(foot.xy+q*k,stood.z/stood.w*foot.w,foot.w);
      } }`,
  /* glsl */ `varying vec2 vQ, vIn; varying vec4 vK, vCome; varying float vA, vPale, vLow, vLies; uniform sampler2D tSigns;
    vec2 cut(vec2 q){ return texture2D(tSigns,vec2((vK.x+clamp(q.x+0.5,0.004,0.996))/${COLS}.0,1.0-(vK.y+1.0-clamp(q.y+0.5,0.004,0.996))/${rows}.0)).rg*smoothstep(0.58,0.50,max(abs(q.x),abs(q.y))); }
    void main(){
      vec2 drift=vec2(vK.z-uTime*0.010,uTime*0.016);
      if (vK.w>0.5) {
        float t=vQ.y+0.5, streak=texture2D(uNoise,vec2(vQ.x*0.30+vK.z,t*0.04-uTime*0.006)).g, puff=texture2D(uNoise,vQ*vec2(0.4,0.6)+drift).r;
        float a=smoothstep(0.03,0.16,t)*smoothstep(1.0,mix(0.84-0.12*vPale,0.86,vLies),t)*mix(1.0,mix(0.80-0.25*vPale,0.85,vLies),t)*smoothstep(0.5,0.05,abs(vQ.x))*(0.25+0.9*streak)*(0.55+0.7*puff)*vA*mix(softDepth(0.8),1.0,vLies*smoothstep(0.55,0.8,t));
        gl_FragColor=vec4(mix(vec3(1.0,0.41,0.11),vec3(0.42,0.50,0.74),vPale)*a*0.52,a*0.10); return;
      }
      if (vCome.x>0.5) { // from the side one sees the light on its way: it leaves the board, spreads, and takes the family's shape where the mist is thick
        vec2 b=vCome.zw, q=vQ*1.5, w=vec2(texture2D(uNoise,q*0.9+drift).r,texture2D(uNoise,q*0.8-drift*1.6).g)-0.5;
        float n=texture2D(uNoise,q*0.32+drift*1.2,1.5).r*0.65+texture2D(uNoise,q*0.8-drift*1.8,1.5).g*0.35, open=mix(0.25,1.0,vCome.y), up=clamp(dot(q-b,-b)/dot(b,b),0.0,1.5), ray=0.0;
        vec2 s=cut(b+(q+w*0.045-b)/open);
        for (int i=0;i<9;i++) ray+=cut(b+(q+w*0.05-b)/(open*(0.28+0.08*float(i)))).g*(0.4+0.075*float(i));
        float high=smoothstep(0.62,1.28,up), edge=smoothstep(0.10+0.30*n,0.72+0.30*n,s.r*0.50+s.g*0.62), core=smoothstep(0.45,0.95,s.g)*edge;
        edge=max(edge,0.45*smoothstep(0.45,0.8,s.g)); // eyes are only darker places in it
        float torn=mix(1.0,smoothstep(0.30,0.60,n),0.25+0.30*high), shape=edge*mix(1.05,0.62,high)*torn, shaft=ray/6.3*smoothstep(0.05,0.40,up)*smoothstep(1.30,0.70,up)*(0.35+1.0*n), dim=smoothstep(0.0,0.6,s.g)*0.30, origin=exp(-dot(q-b,q-b)*7.0)*(0.5+0.8*n);
        gl_FragColor=vec4((mix(vec3(0.95,0.26,0.04),vec3(1.10,0.50,0.13),core)*shape*0.80+vec3(1.0,0.42,0.12)*(shaft*1.15+origin*0.20))*vA,(dim+shape*mix(0.45,0.32,core)+shaft*0.22)*vA); return;
      }
      // the sign fills the middle two thirds, the mist it lies on reaches further
      float n1=texture2D(uNoise,vQ*vec2(0.22,0.40)+drift,2.0).r, n2=texture2D(uNoise,vQ*vec2(0.5,0.9)-drift*1.7,2.0).g, n3=texture2D(uNoise,vQ*2.9+drift*2.3).r;
      vec2 q=vQ*1.5+(vec2(n2,n3)-0.5)*0.022, c=clamp(q+0.5,0.004,0.996), s=texture2D(tSigns,vec2((vK.x+c.x)/${COLS}.0,1.0-(vK.y+1.0-c.y)/${rows}.0)).rg;
      float body=smoothstep(1.02,0.35,length(vQ)*2.0+(n1-0.5)*0.7)*smoothstep(0.5,0.36,max(abs(vQ.x),abs(vQ.y))), near=mix(softDepth(0.25),1.0,vLies);
      // where the beam comes in it is bright, and it tires on the way across
      float reach=dot(q,vIn)+0.5, veil=smoothstep(0.22,0.62,n1*0.6+n2*0.4), full=mix(1.25,0.55,smoothstep(0.0,1.0,reach))*(0.72+0.40*veil);
      float edge=smoothstep(0.12+0.34*n3,0.80+0.20*n3,mix(s.r*0.70+s.g*0.50,s.g*1.1,vPale)); // the mist frays it; an uncut board throws only a soft patch, since a crisp square looks like a fault
      edge*=mix(1.0,smoothstep(0.62,0.20,length(q)+(n1-0.5)*0.5)*(0.35+0.9*veil),vPale); // moonlight hardly holds together
      edge*=mix(1.0,smoothstep(-0.42,-0.02,q.y+(n1-0.5)*0.35),vLow*(1.0-vLies)); // its foot is lost in the mist it stands on
      if (vPale+vLies<0.5) { // it comes in low and bright, and thins toward the top, where the mist takes it apart
        float high=smoothstep(0.30,1.0,reach), thin=mix(1.0,mix(0.58,1.10,smoothstep(0.34,0.60,n3*0.5+n2*0.5)),0.35+0.65*high);
        full=mix(1.65,0.62,smoothstep(0.05,0.95,reach))*(0.72+0.40*veil)*thin;
      }
      float lit=edge*full*vA*near, glow=s.g*(1.0-edge)*body*vA*near*0.30*(0.5+veil), mist=body*0.66*(0.75+0.35*n2)*vA*near*(1.0-vLies);
      if (vLies>0.5) { // on the ground it is only light: a negative share makes what lies there brighter instead of covering it, so leaves and grass stay to be seen
        float far=smoothstep(0.25,0.95,reach), torn=mix(0.55-0.30*far,1.2,smoothstep(0.30+0.08*far,0.60,n3*0.6+n2*0.4)); // it comes apart on the way
        edge=max(edge,0.5*smoothstep(0.35,0.70,s.g)); // eyes glow softly instead of staring
        float pool=(edge*mix(1.75,0.55,smoothstep(0.0,0.9,reach))*torn+s.g*(1.0-edge)*body*0.22)*vA;
        gl_FragColor=vec4(mix(vec3(1.0,0.42,0.03),vec3(0.42,0.50,0.74),vPale)*pool*0.52,-pool*1.2); return;
      }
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
