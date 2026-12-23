import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { crystalMaterial, shard, type Tint } from '../maps/glasswood/crystal';

const picture = (name: string) => new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}scenes/${name}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; });

/** A crystal that shows a far place. Lamp glass remembers every light it has seen, so the lamps in the picture are what wakes it. */
export class Memory {
  readonly solid: THREE.Mesh;
  readonly glow: THREE.Mesh;
  private wake = { value: 0 }; private image = { value: null as THREE.Texture | null };

  constructor(pipe: Pipeline, name: string, seed: number, readonly at: THREE.Vector3, private height: number, width: number, tint: Tint, readonly tone: THREE.Color, gain = 1) {
    const g = shard(seed, height, width, tint);
    this.solid = new THREE.Mesh(g, crystalMaterial({ still: true }));
    this.solid.castShadow = this.solid.receiveShadow = true;
    this.glow = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uWake: this.wake, uImage: this.image, uTone: { value: tone }, uGain: { value: gain }, uBox: { value: new THREE.Vector2(width, height) } },
      vertexShader: /* glsl */ `attribute vec2 aGem; attribute vec3 aEdge; varying vec2 vGem, vP; varying vec3 vEdge; uniform vec2 uBox;
        void main(){ vGem=aGem; vEdge=aEdge; vec4 v=modelViewMatrix*vec4(position,1.), o=modelViewMatrix*vec4(0.,0.,0.,1.); vP=vec2((v.x-o.x)/uBox.x+0.5, position.y/uBox.y); gl_Position=projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `varying vec2 vGem, vP; varying vec3 vEdge; uniform sampler2D tDepth, uNoise, uImage; uniform vec2 uRes, uNF; uniform float uTime, uWake, uGain; uniform vec3 uTone;
        float viewZ(float d){ float n=uNF.x,f=uNF.y; return n*f/(f-d*(f-n)); }
        void main(){
          float seen=smoothstep(-0.25,-0.05,viewZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)); // hidden by whatever stands in front
          vec3 h=fract(vGem.y*vec3(17.31,53.77,91.13)); vec2 p=vP, w=vec2(texture2D(uNoise, vP*0.4+uTime*0.01).r, texture2D(uNoise, vP*0.4-uTime*0.012).g)-0.5;
          p+=(h.xy-0.5)*vec2(0.07,0.035)+w*0.018; // every face shows it from a slightly different side
          vec3 c=texture2D(uImage, clamp(p,0.01,0.99)).rgb; float l=dot(c,vec3(0.3,0.6,0.1));
          float from=distance(vP*vec2(1.0,1.7), vec2(0.5,0.62)), k=smoothstep(from*0.9-0.05, from*0.9+0.45, uWake*1.6);
          vec3 e=fwidth(vEdge)+1e-5, n=vEdge/e; float bevel=1.0-smoothstep(0.5,1.8,min(n.x,min(n.y,n.z)));
          float soft=1.0-smoothstep(0.0,0.2,min(vEdge.x,min(vEdge.y,vEdge.z)));
          c=pow(c,vec3(1.25))*(1.1+2.6*smoothstep(0.35,0.9,l))*uGain*mix(vec3(1.0),uTone,0.2);
          gl_FragColor=vec4((c*k + uTone*uWake*(bevel*0.9+soft*soft*0.16+0.02))*seen,1.0);
        }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    }));
    for (const m of [this.solid, this.glow]) { m.position.copy(at); m.frustumCulled = false; }
    (this.glow.material as THREE.Material).addEventListener('dispose', () => this.image.value?.dispose()); // goes with its world
    this.set(0, 0);
    picture(name).then((t) => { this.image.value = t; }, () => { /* the crystal still lights up */ });
  }

  /** `grown`: how far it has come out of the ground, 0 to 1. `awake`: how bright the picture is. */
  set(grown: number, awake: number) {
    this.wake.value = awake;
    for (const m of [this.solid, this.glow]) { m.position.y = this.at.y - this.height * (1 - grown); m.visible = grown > 0; }
    this.glow.visible = awake > 0.002;
  }
  /** Middle of the light in it. */
  heart(out: THREE.Vector3) { return out.copy(this.at).setY(this.at.y + this.height * 0.4); }
}
