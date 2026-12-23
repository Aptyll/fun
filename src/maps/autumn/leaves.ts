import * as THREE from 'three';
import { U } from '../../render/material';
import { rng } from '../../world/layout';

/** Loose leaves tumbling across the view, lit like the rest of the opaque world. Gusts tear off more and hurry them along. */
export function buildFallingLeaves(): THREE.Mesh {
  const r = rng(8), FEW = 150, N = 420, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, -0.2, 0.12, 0.45, 1, 0, 0, -0.2, 0.12, -0.45], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, () => r())), 4));
  g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uHero: U.uHero, uSunDir: U.uSunDir, uAirlit: U.uAirlit, uWind: U.uWind },
    vertexShader: /* glsl */ `attribute vec4 aR; uniform float uTime; uniform vec2 uWind; uniform vec3 uHero, uSunDir, uAirlit; varying vec3 vC;
      mat3 rot(vec3 a){ vec3 s=sin(a),c=cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
      void main(){ vec3 B=vec3(36.,9.,28.); float t=uTime;
        vec3 p=aR.xyz*B+vec3(-(t+uWind.y)*(0.7+aR.w*0.6),-t*(0.45+aR.x*0.3),(t+uWind.y)*0.35);
        float extra=float(gl_InstanceID-${FEW})/${N - FEW}.0, size=extra<0.0?1.0:smoothstep(extra,extra+0.12,uWind.x); p.x+=sin(t*1.1+aR.w*30.)*0.5; p.z+=cos(t*0.9+aR.y*30.)*0.4;
        vec3 o=vec3(uHero.x,0.,uHero.z)-B*vec3(.5,0.,.5); p=mod(p-o,B)+o; size*=1.0-smoothstep(0.035,0.06,0.17*projectionMatrix[1][1]/length((viewMatrix*vec4(p,1.)).xyz)); // none so near a scene's camera that it stands large in the picture
        mat3 R=rot(vec3(t*(1.+aR.x*2.)+aR.y*9.,aR.z*6.+t*.7,t*(.6+aR.w)+aR.x*9.)); vec3 q=R*(position*(0.10+0.07*aR.w)*size); vec3 n=R*vec3(0.,1.,0.);
        float l=abs(dot(n,uSunDir)); vC=mix(vec3(0.55,0.10,0.02),vec3(1.0,0.42,0.09),aR.x)*(0.3+1.5*l)*uAirlit;
        gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.name = 'falling leaves';
  return o;
}
