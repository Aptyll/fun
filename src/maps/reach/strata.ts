import type { PatchOptions } from '../../render/material';

/**
 * Wind-cut sandstone. The baked paint is about 5 cm a pixel, too soft for rock the hero stands beside, so the bake keeps the broad light
 * and this lays the beds over it: uneven layers from cream to deep red that run level through every rock on the map, each with a worn
 * lip and a dark undercut, fine laminations inside them, and grain. Four texture reads on rock pixels, nothing elsewhere.
 */
const HEAD = /* glsl */ `
float layH = 0.0, layWall = 0.0;
float hashL(float n){ return fract(sin(n*91.3458)*47453.5453); }
/** A colour for one bed. Neighbours differ, so the edges between them stay crisp. */
vec3 bedColour(float id){
  float h = hashL(id);
  vec3 c = mix(vec3(0.66, 0.33, 0.25), vec3(1.02, 0.66, 0.42), smoothstep(0.10, 0.45, h));
  c = mix(c, vec3(1.12, 0.86, 0.58), smoothstep(0.50, 0.70, h));
  return mix(c, vec3(1.26, 1.10, 0.86), smoothstep(0.84, 0.92, h));
}`;

/** `pull` is how far the kit's own hue gives way, `scale` under 1 makes thicker beds for rock seen from afar, `after` runs last. */
export const layered = ({ pull, gain, scale = 1, after = '' }: { pull: number; gain: number; scale?: number; after?: string }): PatchOptions => ({
  fragHead: HEAD,
  color: /* glsl */ `{
    float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y;
    layWall = 1.0 - smoothstep(0.50, 0.86, abs(up));
    vec3 n1 = textureLod(uNoise, vWPos.xz*0.014, 4.0).rgb, n2 = textureLod(uNoise, vWPos.zx*0.11 + vWPos.y*0.02, 2.5).rgb;
    vec2 side = vec2(vWPos.x*0.8 + vWPos.z*0.6, vWPos.y);
    vec3 g1 = texture2D(uNoise, mix(vWPos.xz, side, step(0.2, layWall))*vec2(0.55, 0.9)).rgb;
    float y = (vWPos.y + (n1.r-0.5)*5.0 + (n2.g-0.5)*0.55)*${(1.75 * scale).toFixed(2)} + (g1.r-0.5)*0.16;
    y += 0.55*sin(y*0.9) + 0.22*sin(y*2.3 + 1.7);
    float id = floor(y), f = y - id, px = fwidth(y), near = smoothstep(0.45, 0.10, px);
    vec3 band = mix(bedColour(id - 1.0), bedColour(id), smoothstep(0.0, max(0.05, px), f));
    // laminations: many thin lines, stronger in some beds
    float lam = sin(y*21.0 + (g1.g-0.5)*5.0)*0.5 + 0.5, lamK = smoothstep(0.35, 0.8, hashL(id + 31.0))*smoothstep(0.05, 0.015, px)*layWall;
    band *= 1.0 - 0.20*lam*lamK;
    float under = smoothstep(0.17, 0.0, f)*layWall*near, lip = smoothstep(0.70, 0.93, f)*(1.0 - smoothstep(0.95, 1.0, f))*layWall*near*smoothstep(0.35, 0.6, g1.b*0.6 + hashL(id + 5.0)*0.4);
    // a level top shows one bed: keep it pale and even
    band = mix(vec3(1.06, 0.82, 0.58)*(0.88 + 0.24*n2.b), band, 0.18 + 0.82*layWall);
    float lum = dot(diffuseColor.rgb, vec3(0.34, 0.42, 0.24));
    vec3 c = mix(diffuseColor.rgb*band*0.98, lum*band*vec3(1.42, 1.10, 0.84), ${pull.toFixed(2)})*${gain.toFixed(2)};
    c *= 0.72 + 0.56*g1.g;
    c = mix(c, c*vec3(1.42, 1.34, 1.20) + 0.02, lip*0.75);
    c *= mix(vec3(1.0), vec3(0.42, 0.31, 0.38), under*0.85);
    diffuseColor.rgb = c;
    layH = f*f*(1.0 - smoothstep(0.88 - px*2.0, 1.0, f))*${(0.15 / scale).toFixed(3)}*near + lam*lamK*0.006 + (g1.g-0.5)*0.05 + (n2.g-0.5)*0.10;
  }${after}`,
  surface: /* glsl */ `{
    // tilts the normal by the slope of the height just laid out
    vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1);
    vec3 g = sign(det)*(dFdx(layH)*r1 + dFdy(layH)*r2)*(0.35 + 0.65*layWall);
    // worn edges have too few pixels to measure a slope, and the bake already rounds them
    float sure = (1.0 - smoothstep(0.08, 0.30, length(fwidth(normalize(vNormal)))))*smoothstep(0.06, 0.30, abs(dot(normalize(cross(dx, dy)), normalize(P))));
    g *= sure*min(1.0, 1.1*abs(det)/max(length(g), 1e-9));
    normal = normalize(abs(det)*normal - g);
    roughnessFactor = max(roughnessFactor, 0.85);
  }`,
});
