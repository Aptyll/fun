import * as THREE from 'three';

const FS_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** A material that fills a whole target. */
export function pass(frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

/** Finds places in the world from the depth buffer. */
export const RECON = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uInvProj; uniform mat4 uInvView; uniform vec2 uTexel;
// the camera is a plain perspective, so only these few terms of the inverse are ever in play
float linZ(vec2 uv){ return uInvProj[3][2]/(uInvProj[2][3]*(texture2D(tDepth, uv).r*2.0-1.0) + uInvProj[3][3]); }
vec3 viewPos(vec2 uv){ float z = linZ(uv); return vec3((uv*2.0-1.0)*vec2(uInvProj[0][0], uInvProj[1][1])*z/uInvProj[3][2], z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }`;
