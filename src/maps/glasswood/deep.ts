import type { PatchOptions } from '../../render/material';

/**
 * Light welling up from the glowing deep: strongest far down and on faces that look down or outward, crossed by slow
 * ripples as if from water. `reach` is the height in metres where the last of it fades; `wash` sends some up the walls.
 */
export const rising = (reach = 1.5, k = 1, wash = 0) => /* glsl */ `{
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float low = smoothstep(${reach.toFixed(1)}, -20.0, vWPos.y), rim = exp(-abs(vWPos.y + 1.0)*0.5);
  vec2 q = vec2(vWPos.x + vWPos.z*0.6, vWPos.y*0.8 + vWPos.z*0.5)*0.085;
  float a = texture2D(uNoise, q + vec2(uTime*0.011, uTime*0.007), 2.5).r, b = texture2D(uNoise, q*1.31 - vec2(uTime*0.009, -uTime*0.012), 2.5).g;
  float ripple = pow(1.0 - clamp(abs(a - b)*7.0, 0.0, 1.0), 3.0);
  float face = 0.50 - 0.50*wn.y + 0.22*max(0.0, wn.z);
  outgoingLight += diffuseColor.rgb*vec3(0.16, 1.05, 1.0)*(low*face*(1.7 + 2.6*ripple) + rim*max(0.0, face - 0.3)*0.5 + ${wash.toFixed(2)}*step(0.0, vWPos.y)*exp(-vWPos.y*0.20)*face*(0.25 + 1.6*ripple))*${k.toFixed(2)};
}`;

/** Autumn sandstone turned to cave rock: slate blue with silver ledges and damp dark seams. */
const SLATE = (amount: number, dark = 1) => /* glsl */ `{
  float l = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
  vec3 slate = mix(vec3(0.036, 0.036, 0.110), vec3(0.50, 0.56, 0.74), smoothstep(0.02, 0.62, l));
  // seams run down the walls and lie flat across the ledges
  float ledge = smoothstep(0.5, 0.8, abs(inverseTransformDirection(normalize(vNormal), viewMatrix).y));
  vec2 q = vec2(vWPos.x*0.7 + vWPos.z*0.6, vWPos.y*0.55)*0.32, flatq = vWPos.xz*0.22;
  float seam = mix(texture2D(uNoise, q).g, texture2D(uNoise, flatq).g, ledge);
  slate *= mix(vec3(0.62, 0.70, 0.86), vec3(1.08, 1.04, 1.0), smoothstep(0.36, 0.60, seam));
  diffuseColor.rgb = mix(diffuseColor.rgb, slate, ${amount.toFixed(2)})*${dark.toFixed(2)};
}`;

export const ROCK: PatchOptions = { ground: 0.4, rim: 0.35, color: SLATE(1), late: rising(1.5, 1, 0.5) };
export const STONES: PatchOptions = { ground: 0.55, rim: 0.35, color: SLATE(0.92, 1.05), late: rising(0.5) };
export const DEEP: PatchOptions = { rim: 0.2, open: true, color: SLATE(1, 0.8), late: rising(-1, 1.15) };
