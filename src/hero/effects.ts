import * as THREE from 'three';
import type { CombatFx } from '../world/combatfx';
import { additive, painted } from '../world/fx';
import type { Pipeline } from '../render/pipeline';
import { floorAt } from '../game/ground';
import { TONE } from './tones';

/** Lets a material flash in the hostile colour. The returned value is the strength, 0 to 1. */
export function struckFlash(m: THREE.Material, flash = { value: 0 }) {
  if (m.userData.struck) return m.userData.struck as { value: number }; // a second hero in the same clothes, as on the ability screen
  m.userData.struck = flash;
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.uniforms.uStruck = flash;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uStruck;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.25, 0.16, 0.42), uStruck);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `struck${key.call(m)}`;
  return flash;
}

const EMBERS = 320;

/** Embers shed by the hero, and the glow of the two eyes under the hood. Both burn brighter in a fight. */
export class SpiritFire {
  readonly group = new THREE.Group();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(EMBERS * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage); // position, birth
  private go = new THREE.InstancedBufferAttribute(new Float32Array(EMBERS * 4), 4).setUsage(THREE.DynamicDrawUsage); // velocity, life
  private eyes = new THREE.InstancedBufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage);
  private heat = { value: 0 };
  private life = { value: 1 };
  private next = 0;
  private owed: number[] = [];
  private seed = 1;

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1), quads = (count: number, attrs: Record<string, THREE.InstancedBufferAttribute>) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = count;
      for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
      return g;
    };
    const embers = new THREE.Mesh(quads(EMBERS, { aAt: this.at, aGo: this.go }), additive(pipe,
      /* glsl */ `attribute vec4 aAt, aGo; uniform float uTime; varying float vK; varying vec2 vQ; void main(){ vQ=position.xy; float a=uTime-aAt.w, k=a/aGo.w; vK=k;
        float h=fract(aAt.w*91.7+aGo.x*13.1); vec3 p=aAt.xyz+aGo.xyz*(1.0-exp(-a*1.8))/1.8+vec3(0.,0.42,0.)*a*a;
        p+=vec3(sin(a*5.0+h*40.0),0.,cos(a*4.3+h*31.0))*0.09*a+vec3(-0.35,0.,0.15)*a*a*0.5;
        float s=(k<0.0||k>1.0)?0.0:(0.048+0.080*h*h)*(1.0-k*k)*smoothstep(0.0,0.08,k);
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*s*vec2(1.0,1.5); gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying float vK; varying vec2 vQ; void main(){ float r=length(vQ)*2.0, d=exp(-r*r*9.0)*2.2+pow(max(0.,1.-r),2.0)*0.5;
        gl_FragColor=vec4(mix(vec3(1.0,0.42,0.08),vec3(1.0,0.11,0.01),smoothstep(0.0,0.6,vK))*d*(1.0-vK*0.75)*2.4*softDepth(0.04),1.0); }`));
    const glow = new THREE.Mesh(quads(2, { aAt: this.eyes }), additive(pipe,
      /* glsl */ `attribute vec3 aAt; varying vec2 vQ; uniform float uHeat; void main(){ vQ=position.xy*2.0; vec4 v=viewMatrix*vec4(aAt,1.); v.xyz-=normalize(v.xyz)*0.05;
        v.xy+=position.xy*(0.30+0.16*uHeat); gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; uniform float uHeat, uLife; void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.56,0.12)*(exp(-r*r*34.0)*0.7+pow(max(0.,1.-r),3.0)*0.10)*(0.6+uHeat*1.0)*uLife*softDepth(0.03),1.0); }`, { uHeat: this.heat, uLife: this.life }));
    embers.frustumCulled = glow.frustumCulled = false;
    this.group.add(embers, glow);
  }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  setEye(i: number, p: THREE.Vector3) { this.eyes.setXYZ(i, p.x, p.y, p.z); this.eyes.needsUpdate = true; }

  /** Sheds `rate` embers a second from around `p`. `slot` keeps each source's fractions apart. */
  shed(slot: number, rate: number, dt: number, t: number, p: THREE.Vector3, spread: number, drift: THREE.Vector3) {
    let n = (this.owed[slot] ?? 0) + rate * dt;
    for (; n >= 1; n--) {
      const i = this.next, r = () => (this.rnd() - 0.5) * 2;
      this.next = (i + 1) % EMBERS;
      this.at.setXYZW(i, p.x + r() * spread, p.y + r() * spread, p.z + r() * spread, t - this.rnd() * dt);
      this.go.setXYZW(i, drift.x + r() * 0.35, drift.y + 0.35 + this.rnd() * 0.55, drift.z + r() * 0.35, 0.7 + this.rnd() * 0.9);
      this.at.needsUpdate = this.go.needsUpdate = true;
    }
    this.owed[slot] = n;
  }

  update(heat: number, life = 1) { this.heat.value = heat; this.life.value = life; }

  clear() { this.at.array.fill(-99); this.at.needsUpdate = true; this.owed = []; this.seed = 1; }
}

const WAVES = 6, WAVE_SPEED = 15, WAVE_RANGE = 9, TONGUES = 11;
export interface Wave { at: THREE.Vector3; drift: THREE.Vector3; met: Set<unknown> }

/**
 * Crescents of fire that race over the ground from a cut: a burning edge with flames standing on it. They leave small fires and soot behind.
 * One that returns is a wheel of two crescents, turning as it flies, on a thread of light that leads back to the hero.
 */
export class EmberWave {
  readonly mesh = new THREE.Group();
  private shapes: THREE.InstancedBufferGeometry[] = [];
  private live: (Wave & { dropped: number; heading: number; gone: number; range: number; returns: boolean; back: number; tint: THREE.Color; grown: number })[] = []; // back: metres flown since it turned round, or -1
  private rows: { put: THREE.InstancedBufferAttribute; fade: THREE.InstancedBufferAttribute; hue: THREE.InstancedBufferAttribute }[]; // position, heading; strength, size; colour, height of the flames

  constructor(pipe: Pipeline, private fx: CombatFx) {
    const q = new THREE.PlaneGeometry(1, 1);
    const layer = (per: number, mat: THREE.Material) => {
      const g = new THREE.InstancedBufferGeometry(), row = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(WAVES * 2 * n), n, false, per).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      const put = row(4), fade = row(2), hue = row(4);
      g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('aPut', put); g.setAttribute('aFade', fade); g.setAttribute('aHue', hue);
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.renderOrder = per > 1 ? 2 : 1;
      this.mesh.add(m);
      this.shapes.push(g);
      return { put, fade, hue };
    };
    this.rows = [
      layer(1, painted(pipe,
        /* glsl */ `attribute vec4 aPut, aHue; attribute vec2 aFade; flat varying vec3 vTint; varying vec2 vQ; varying float vK, vS; void main(){ vQ=position.xy*2.0; vK=aFade.x; vTint=aHue.rgb; vS=aPut.w*7.0;
          vec3 l=vec3(position.x*3.1*aFade.y, 0.0, position.y*2.7*aFade.y-0.5); l.y=0.20+0.35*(1.0-vQ.x*vQ.x); float c=cos(aPut.w), s=sin(aPut.w);
          gl_Position=projectionMatrix*viewMatrix*vec4(aPut.xyz+vec3(l.x*c+l.z*s, l.y, -l.x*s+l.z*c),1.); }`,
        /* glsl */ `varying vec2 vQ; varying float vK, vS; flat varying vec3 vTint; void main(){
          float n=texture2D(uNoise, vec2(vQ.x*0.55+vS, vQ.y*0.14+uTime*0.9)).r, m=texture2D(uNoise, vec2(vQ.x*1.3, vQ.y*0.22+uTime*1.5)).g;
          float front=0.82-0.85*vQ.x*vQ.x, d=front-vQ.y, side=smoothstep(1.0,0.62,abs(vQ.x)+(n-0.5)*0.3); // d: distance behind the leading edge
          float tail=0.95-0.65*abs(vQ.x), k=clamp(1.0-d/tail,0.0,1.0), a=smoothstep(0.0,0.03,d)*smoothstep(0.02,0.16,k-(1.0-n)*0.42-(m-0.5)*0.35+0.12*k);
          float h=0.20+0.42*k*k+0.40*exp(-d*15.0)+(m-0.5)*0.45*(1.0-k*0.6); h=mix(h,floor(h*7.0+0.5)/7.0,0.45);
          gl_FragColor=vec4(burn(h,vTint),0.80)*a*side*vK*softDepth(0.12); }`)),
      layer(TONGUES, painted(pipe,
        /* glsl */ `attribute vec4 aPut, aHue; attribute vec2 aFade; flat varying vec3 vTint; varying vec2 vQ; varying float vK, vS; uniform float uTime; void main(){ float i=float(gl_InstanceID % ${TONGUES}), x=(i/${TONGUES - 1}.0)*1.72-0.86, h=fract(sin(i*12.9+aPut.w)*43758.5);
          vQ=position.xy+0.5; vK=aFade.x; vTint=aHue.rgb; vS=h; float s=(1.25-0.75*x*x)*(0.8+0.4*h)*aFade.y*aHue.w*(0.4+0.6*vK), c=cos(aPut.w), n=sin(aPut.w);
          vec3 l=vec3(x*1.55*aFade.y, 0.06, (0.66-0.85*x*x)*1.35*aFade.y-0.5+0.12*sin(uTime*19.0+h*40.0)); vec4 v=viewMatrix*vec4(aPut.xyz+vec3(l.x*c+l.z*n, l.y, -l.x*n+l.z*c),1.0);
          vec2 back=(viewMatrix*vec4(-n,0.0,-c,0.0)).xy; v.xy+=vec2(position.x*0.95, position.y+0.36)*s + back*vQ.y*vQ.y*0.75*s; gl_Position=projectionMatrix*v; }`, // flames lean back in the wind of their own speed
        /* glsl */ `varying vec2 vQ; varying float vK, vS; flat varying vec3 vTint; void main(){ vec3 d=tongue(uTime*1.9+vS*5.0, vS>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
          float a=smoothstep(0.55-0.5*vK,0.8-0.5*vK,d.g); gl_FragColor=vec4(burn(d.r+0.12*a,vTint)*(0.75+0.5*d.b),0.85)*a*softDepth(0.12); }`)),
    ];
    this.mesh.visible = false;
  }

  /** `reach` stretches how far it goes. Waves that share `met` strike each target once between them. `returns` brings it back to the hero. `grown` (0 to 4) is how far the ability has been taken. */
  send(from: THREE.Vector3, heading: number, reach: number, met = new Set<unknown>(), returns = false, tint = TONE.fire, grown = 0) {
    if (this.live.length === WAVES) this.live.shift();
    const drift = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    this.live.push({ at: from.clone().addScaledVector(drift, 1.0), drift: drift.multiplyScalar(WAVE_SPEED * 0.2), heading, gone: 0, dropped: 0, range: WAVE_RANGE * reach, met, returns, back: -1, tint, grown });
  }

  /** Moves every wave and returns those still burning. `home` is where returning waves go. */
  update(dt: number, home: THREE.Vector3): Wave[] {
    for (const w of this.live) {
      if (w.returns && w.back < 0 && w.gone >= w.range) { w.back = 0; w.met = new Set(); this.fx.spikes(w.at, 1.5, 9, w.tint); }
      if (w.back < 0) continue;
      w.heading = Math.atan2(home.x - w.at.x, home.z - w.at.z);
      w.drift.set(Math.sin(w.heading), 0, Math.cos(w.heading)).multiplyScalar(WAVE_SPEED * 0.2);
      w.back += WAVE_SPEED * dt;
      w.range = w.gone + Math.max(0, Math.hypot(home.x - w.at.x, home.z - w.at.z) - 0.7); // ends in the hero's hands, wherever they went
    }
    this.live = this.live.filter((w) => w.gone < w.range && w.back < 40);
    let n = 0;
    this.live.forEach((w) => {
      w.gone += WAVE_SPEED * dt;
      w.at.x += Math.sin(w.heading) * WAVE_SPEED * dt; w.at.z += Math.cos(w.heading) * WAVE_SPEED * dt;
      w.at.y = floorAt(w.at.x, w.at.z);
      const k = Math.min(1, (w.range - w.gone) / 2.5, w.back < 0 ? 1 : 0.25 + w.back / 2), size = 0.7 + 0.3 * Math.min(1, w.gone / 2.5);
      for (let side = 0; side < (w.returns ? 2 : 1); side++, n++) for (const { put, fade, hue } of this.rows) {
        put.setXYZW(n, w.at.x, w.at.y, w.at.z, w.heading + (w.returns ? side * Math.PI + (w.gone / WAVE_SPEED) * 17 : 0));
        fade.setXY(n, k, size); hue.setXYZW(n, w.tint.r, w.tint.g, w.tint.b, 1 + 0.13 * w.grown);
      }
      if (w.gone - w.dropped > 0.6 - 0.08 * w.grown) { // small fires in its wake, soot under some
        const n = Math.round(w.gone / 0.6), side = ((w.gone * 1.03) % 1) * 1.9 - 0.95, x = w.at.x + Math.cos(w.heading) * side, z = w.at.z - Math.sin(w.heading) * side;
        w.dropped = w.gone;
        this.fx.flame(new THREE.Vector3(x, floorAt(x, z) + 0.03, z), 0.75 + 0.65 * k * ((n * 0.37) % 1), 0.45 + 0.35 * ((n * 0.71) % 1) + 0.06 * w.grown, { color: w.tint });
        if (w.back >= 0) { const chest = home.clone().setY(home.y + 0.9); this.fx.strand(w.at.clone().setY(w.at.y + 0.4), chest, 0.2 + 0.03 * w.grown, 0.16, w.tint); }
        if (n % 3 === 1) this.fx.scorch(w.at, 1.15, 0, 2.6);
      }
    });
    for (const { put, fade, hue } of this.rows) put.needsUpdate = fade.needsUpdate = hue.needsUpdate = true;
    this.shapes.forEach((g, i) => { g.instanceCount = n * (i ? TONGUES : 1); });
    this.mesh.visible = this.live.length > 0;
    return this.live;
  }

  clear() { this.live = []; this.mesh.visible = false; }
}
