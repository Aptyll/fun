import type { PatchOptions } from '../render/material';

/**
 * Bedded sandstone for cliffs and crags, worked out in the shader. The baked paint is about 5 cm a pixel, too coarse for rock that fills
 * a third of the screen at the rim, so the bake keeps the broad light and this adds what breaks it up: tilted beds of uneven thickness,
 * upright joints that cross only some of them, a pale lip on every ledge with shade tucked beneath, and grain.
 * Costs five texture reads on rock pixels, nothing elsewhere. No download.
 */
const FRAG_HEAD = /* glsl */ `
float rockH = 0.0, rockJoint = 0.0, rockWall = 0.0, rockLip = 0.0, rockGap = 0.0;
float hash1(float n){ return fract(sin(n*91.3458)*47453.5453); }
/** Lays out the beds at a point: height in metres for the bump, and where lips and gaps are. */
float beds(vec3 p, float up, float grain, float mid, float big){
  float wall = 1.0 - smoothstep(0.55, 0.85, abs(up));
  // tilted, gently folded, and thicker in some places than others
  float y = p.y*0.42 + p.x*0.050 - p.z*0.030 + (big - 0.5)*1.8 + (mid - 0.5)*0.42;
  y += 0.62*sin(y*1.37) + 0.21*sin(y*3.1 + 1.7);
  float id = floor(y), f = y - id, px = fwidth(y), far = smoothstep(0.35, 0.08, px);
  // two sets of upright joints, shifted from bed to bed
  vec2 j = vec2(dot(p.xz, vec2(0.83, 0.56)), dot(p.xz, vec2(-0.56, 0.83)))*0.27 + vec2(hash1(id), hash1(id + 7.0))*5.0*wall + (mid - 0.5)*0.22;
  j += 0.33*sin(j*2.1);
  // each line opens or stays shut as a whole, so both of its sides agree
  vec2 line = floor(j + 0.5), jd = abs(j - line)/0.27 + (mid - 0.5)*0.12;
  vec2 open = smoothstep(0.42, 0.58, big*0.4 + vec2(hash1(line.x*3.1 + id*5.3), hash1(line.y*4.7 + id*8.9 + 3.0))*0.6);
  vec2 cut = smoothstep(0.11, 0.0, jd)*open;
  float joint = max(cut.x, cut.y)*mix(1.0, smoothstep(0.0, 0.12, min(f, 1.0 - f)), wall);
  float under = smoothstep(0.15, 0.0, f + (mid - 0.5)*0.08)*wall, lip = smoothstep(0.62, 0.90, f + (mid - 0.5)*0.12)*(1.0 - smoothstep(0.90, 1.0, f))*smoothstep(0.35, 0.65, mid*0.6 + hash1(id + 2.0)*0.4)*wall;
  rockGap = max(under*0.85, joint)*far;
  rockLip = lip*far*(1.0 - joint);
  // every bed swells toward its lip, then drops back to the next one down
  float block = hash1(id*1.7 + floor(j.x)*0.37*step(0.5, open.x) + floor(j.y)*0.91*step(0.5, open.y));
  rockH = f*f*(1.0 - smoothstep(0.86 - px*2.0, 1.0, f))*0.24*far;
  rockJoint = (mid - 0.5)*0.22 - joint*0.10*far;
  rockWall = wall;
  return mix(0.5, block, 0.35 + 0.65*far);
}`;

/** `pale` lightens the bake, whose browns are darker than sunlit sandstone. */
const color = (pale: number, before: string) => /* glsl */ `${before}
{
  float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y;
  vec2 q = vec2(vWPos.x*0.8 + vWPos.z*0.6, vWPos.y);
  float grain = texture2D(uNoise, mix(q, vWPos.xz, step(0.75, up))*0.36, 1.0).g, mid = textureLod(uNoise, vWPos.xz*0.05 + vWPos.y*0.035, 3.0).g, big = textureLod(uNoise, vWPos.xz*0.012 + vWPos.y*0.006, 3.0).r;
  float block = beds(vWPos, up, grain, mid, big);
  float grey = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  vec3 c = mix(vec3(grey), diffuseColor.rgb, 0.72)*${pale.toFixed(2)};
  c *= mix(vec3(0.80, 0.74, 0.80), vec3(1.20, 1.13, 1.04), block)*(0.86 + 0.28*grain);
  c = mix(c, vec3(0.62, 0.42, 0.32)*(0.8 + 0.4*grain), rockLip*0.42);
  c *= mix(vec3(1.0), vec3(0.34, 0.25, 0.30), rockGap);
  diffuseColor.rgb = c;
}`;

const surface = /* glsl */ `{
  // tilt the normal by the slope of the height just laid out
  vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, normal), r2 = cross(normal, dx);
  vec3 face = cross(dx, dy); float det = dot(dx, r1);
  // rockWall scales the slope, not the height: it changes across worn edges, which would stitch them with dots
  float hx = dFdx(rockH)*rockWall + dFdx(rockJoint), hy = dFdy(rockH)*rockWall + dFdy(rockJoint);
  vec3 g = sign(det)*(hx*r1 + hy*r2);
  // worn edges and faces seen almost edge on have too few pixels to measure a slope, and the bake already rounds them
  float sure = (1.0 - smoothstep(0.06, 0.25, length(fwidth(normalize(vNormal)))))*smoothstep(0.06, 0.30, abs(dot(face/max(length(face), 1e-12), normalize(P))));
  g *= sure*min(1.0, 1.1*abs(det)/max(length(g), 1e-9));
  normal = normalize(normal - g/max(abs(det), 1e-9)); // a face seen exactly edge on has no slope at all, and stays as it is
  roughnessFactor = max(roughnessFactor, 0.82);
}`;

export const bedded = (pale: number, before = ''): PatchOptions => ({ fragHead: FRAG_HEAD, color: color(pale, before), surface });
