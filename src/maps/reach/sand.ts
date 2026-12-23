import * as THREE from 'three';
import type { PatchOptions } from '../../render/material';
import { edgeDist, fbm2, pathDist, smooth, type P2 } from '../../world/layout';
import type { GroundPaint } from '../../world/terrain';
import { dune, poolDepth } from './plan';

const C = (h: string) => new THREE.Color(h);
const GOLD = C('#dda770'), PALE = C('#f3d5a4'), ROSE = C('#c48262'), DAMP = C('#8a6242'), PATH = C('#c49468'), MOSS = C('#8d8a48');

export const ground: GroundPaint = (x, z, out) => {
  const a = fbm2(x * 0.12, z * 0.12, 21), b = fbm2(x * 0.4, z * 0.4, 31), p = pathDist(x, z), d = poolDepth(x, z);
  out.copy(GOLD).lerp(PALE, smooth(0.35, 1.0, dune(x, z)) * 0.75).lerp(ROSE, smooth(0.5, 0.72, a) * 0.5).lerp(PALE, smooth(0.55, 0.75, b) * 0.35);
  out.lerp(PATH, smooth(1.2, -0.8, p + (b - 0.5) * 1.6) * 0.6).lerp(ROSE, smooth(2.2, 0, edgeDist(x, z)) * 0.5);
  return out.lerp(MOSS, smooth(-0.62, -0.22, d + (b - 0.5) * 0.5) * 0.7).lerp(DAMP, smooth(-0.16, 0.04, d) * 0.85);
};

/** Wind direction over the dunes, shared by ripples and blowing sand. */
export const WIND: P2 = [0.94, 0.34];

/**
 * Sand: wind ripples of two sizes with a sharp lee edge, dark grains caught between them, thin veils of sand on the move
 * and a few grains that glint. All worked out per pixel, so it never repeats and stays crisp at any zoom.
 */
export const SAND: PatchOptions = {
  fragHead: /* glsl */ `uniform sampler2D uPathMap, uTracks; uniform vec4 uTrackRect;
    vec2 sandG; float sandH;
    /** Ripple height; the crest leans downwind. */
    float ripple(vec2 p, float calm){
      vec2 w = vec2(${WIND[0]}, ${WIND[1]});
      vec3 n = textureLod(uNoise, p*0.0085, 3.0).rgb, m = textureLod(uNoise, p*0.034 + 0.37, 2.5).rgb;
      float a = dot(p, w)*1.9 + (n.r-0.5)*22.0 + (m.g-0.5)*2.6, f = fract(a);
      float s = smoothstep(0.0, 0.72, f)*(1.0-smoothstep(0.72, 1.0, f));
      float b = dot(p, w)*0.36 + (n.g-0.5)*7.0, g = fract(b);
      float l = smoothstep(0.0, 0.7, g)*(1.0-smoothstep(0.7, 1.0, g));
      float amp = smoothstep(0.34, 0.66, n.b*0.5 + m.r*0.5)*calm;
      return s*0.034*amp*calm + l*0.10*calm;
    }`,
  color: /* glsl */ `{
    vec2 p = vWPos.xz, guv = (p - uGroundRect.xy)*uGroundRect.zw;
    float edge = texture2D(uPathMap, guv).r, calm = smoothstep(-0.6, 1.0, edge)*0.85 + 0.15;
    const float E = 0.03;
    sandH = ripple(p, calm);
    sandG = vec2(ripple(p + vec2(E, 0.0), calm) - sandH, ripple(p + vec2(0.0, E), calm) - sandH)/E;
    vec3 base = texture2D(uGroundMap, guv).rgb;
    vec3 fine = texture2D(uNoise, p*0.9).rgb, grit = texture2D(uNoise, p*3.7).rgb, wide = texture2D(uNoise, p*0.05).rgb;
    // painted light: pale on the crests, rosy shade in the troughs
    float crest = smoothstep(0.01, 0.11, sandH);
    vec3 c = base*mix(vec3(0.80, 0.70, 0.70), vec3(1.12, 1.08, 1.02), crest*0.75 + (fine.r-0.5)*0.5 + 0.12);
    c *= 0.86 + 0.28*grit.g;
    c *= mix(vec3(0.90, 0.84, 0.86), vec3(1.06, 1.04, 1.0), smoothstep(0.35, 0.65, wide.g));
    float dark = smoothstep(0.62, 0.80, fine.g*0.55 + grit.r*0.45)*(1.0-crest);
    c = mix(c, base*vec3(0.42, 0.34, 0.40), dark*0.5);
    // veils of sand creeping downwind
    vec2 w = vec2(${WIND[0]}, ${WIND[1]}), q = vec2(dot(p, w), dot(p, vec2(-w.y, w.x)));
    float veil = texture2D(uNoise, vec2(q.x*0.035 - uTime*0.055, q.y*0.21 + sin(q.x*0.3)*0.05)).g * texture2D(uNoise, vec2(q.x*0.012 - uTime*0.02, q.y*0.03)).r;
    c = mix(c, vec3(0.93, 0.73, 0.47), smoothstep(0.30, 0.55, veil)*0.42);
    vec2 tuv = (p - uTrackRect.xy)*uTrackRect.zw, d = uTrackRect.zw*0.07;
    float trod = texture2D(uTracks, tuv).r;
    sandG = sandG*(1.0-trod) - 0.55*vec2(texture2D(uTracks, tuv + vec2(d.x, 0.0)).r - texture2D(uTracks, tuv - vec2(d.x, 0.0)).r, texture2D(uTracks, tuv + vec2(0.0, d.y)).r - texture2D(uTracks, tuv - vec2(0.0, d.y)).r);
    diffuseColor.rgb = c*mix(vec3(1.0), vec3(0.74, 0.66, 0.68), trod);
  }`,
  surface: /* glsl */ `normal = normalize(nonPerturbedNormal - (viewMatrix*vec4(sandG.x, 0.0, sandG.y, 0.0)).xyz*0.95);`,
};

/** Colour bands that run level through all the rock, with fine break-up the bakes are too coarse for. `pull` is how far the kit's own hue gives way. */
const strata = (pull: number, gain: number) => /* glsl */ `{
  vec3 n1 = textureLod(uNoise, vWPos.xz*0.014, 4.0).rgb, n2 = textureLod(uNoise, vWPos.zx*0.09, 3.0).rgb;
  float y = vWPos.y + (n1.r-0.5)*5.0 + (n2.g-0.5)*0.5;
  float broad = texture2D(uNoise, vec2(0.37, y*0.052)).r, thin = texture2D(uNoise, vec2(y*0.21, 0.71)).g;
  vec3 band = mix(vec3(0.80, 0.47, 0.37), vec3(1.10, 0.86, 0.60), smoothstep(0.36, 0.62, broad));
  band = mix(band, vec3(1.22, 1.06, 0.84), smoothstep(0.45, 0.38, thin)*0.85);
  band = mix(band, vec3(0.58, 0.31, 0.29), smoothstep(0.55, 0.61, thin)*0.75);
  // on a level top one thin layer would spread into blotches, so bands belong to the sides
  band = mix(band, vec3(1.02, 0.80, 0.58), smoothstep(0.55, 0.92, normalize(cross(dFdx(vWPos), dFdy(vWPos))).y)*0.85);
  float lum = dot(diffuseColor.rgb, vec3(0.34, 0.42, 0.24));
  vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.8 + (vWPos.z-vWPos.x)*0.4);
  float d1 = texture2D(uNoise, q*0.31).g, d2 = texture2D(uNoise, q*1.1).r;
  diffuseColor.rgb = mix(diffuseColor.rgb*band*0.95, lum*band*vec3(1.42, 1.08, 0.80), ${pull.toFixed(2)})*${gain.toFixed(2)}*(0.74 + 0.28*d1 + 0.26*d2);
}`;

/** Sand settles on anything that faces up. Needs the finished colour, so it goes last. */
const dusted = (much: number) => /* glsl */ `{
  vec3 up = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  float s = texture2D(uNoise, vWPos.xz*0.33).g*0.6 + texture2D(uNoise, vWPos.xz*1.3).r*0.4;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.47, 0.235)*(0.8 + 0.4*s), smoothstep(0.80, 0.97, up.y)*smoothstep(${(0.62 - much * 0.3).toFixed(2)}, ${(0.74 - much * 0.3).toFixed(2)}, s)*0.85);
}`;

export const ROCK: PatchOptions = { ground: 0.5, rim: 0.4, branch: true, color: strata(0.5, 1.05) };
export const FAR_ROCK: PatchOptions = { rim: 0.22, open: true, color: strata(0.85, 1.25) };
export const CLIFF: PatchOptions = { color: strata(0.85, 1.3) + dusted(0.5) };
export const BLOCKS: PatchOptions = { ground: 0.6, color: strata(0.7, 1.12) + dusted(0.4) };
export const SHIPWOOD: PatchOptions = { ground: 0.45, rim: 0.45, branch: true, color: dusted(0.12) };
export const HEAPED: PatchOptions = { ground: 0.4, color: dusted(0.1) };

/** Flagstones with sand lying deep between and over them. */
export const SANDED: PatchOptions = {
  color: /* glsl */ `{
    vec2 guv = (vWPos.xz - uGroundRect.xy)*uGroundRect.zw;
    float edge = texture2D(uPathMap, guv).r, relief = texture2D(roughnessMap, vRoughnessMapUv).r;
    vec3 n1 = texture2D(uNoise, vWPos.xz*0.11).rgb, n2 = texture2D(uNoise, vWPos.zx*0.47).rgb;
    float level = 0.46 + smoothstep(0.40, 0.72, n1.r*0.6 + n2.g*0.4)*0.85 + smoothstep(-1.4, 0.1, edge + (n1.g-0.5)*1.8)*0.62;
    float dust = smoothstep(-0.07, 0.13, level - relief - (n2.b-0.5)*0.22);
    float lum = dot(diffuseColor.rgb, vec3(0.34, 0.42, 0.24));
    vec3 stone = lum*mix(vec3(1.36, 0.90, 0.64), vec3(1.42, 1.08, 0.78), smoothstep(0.3, 0.7, n1.b))*1.12;
    vec3 sand = texture2D(uGroundMap, guv).rgb*(0.82 + 0.36*texture2D(uNoise, vWPos.xz*3.7).g);
    diffuseColor.rgb = mix(stone, sand, dust*0.94);
  }`,
};
