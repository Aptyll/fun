import * as THREE from 'three';

// Short drafts of air that whatever lies on the ground can feel. A few are remembered at once, and each shader works out for itself what they do to it.

const MOST = 10;
/** Seconds until a leaf has crept back to where the map laid it. */
const LASTS = 12;
let next = 0;
/** x, z, how far, when. */
export const DRAFTS = { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, -999)) };

/** Wind rushes outward from `at` for `reach` metres. */
export function draft(time: number, at: THREE.Vector3, reach: number) {
  DRAFTS.value[next].set(at.x, at.z, reach, time);
  next = (next + 1) % MOST;
}
export const stillAir = () => { for (const d of DRAFTS.value) d.w = -999; };

const EACH = (body: string) => /* glsl */ `for (int i = 0; i < ${MOST}; i++) {
    float since = uTime - uDrafts[i].w; if (since < 0.0 || since > ${LASTS.toFixed(1)}) continue;
    vec2 out_ = p - uDrafts[i].xy; float d = length(out_), R = uDrafts[i].z; if (d > R*1.8) continue;
    vec2 way = out_/max(d, 0.05); ${body}
  }`;

export const DRAFT = {
  /** Grass leans away as the gust passes and swings back twice, each time less. `tall` is 0 at the root and 1 at the tip. */
  grass: /* glsl */ `uniform vec4 uDrafts[${MOST}];
vec3 swept(vec2 p, float tall, float own){
  vec3 o = vec3(0.0);
  ${EACH(`float a = since - d*0.055; if (a < 0.0 || a > 2.2) continue;
    float w = (1.0 - smoothstep(0.5*R, R, d))*exp(-a*2.0)*sin(a*(8.2 + 1.6*own));
    o.xz += way*w*1.75*tall; o.y -= min(w*w*0.9, 0.45)*tall;`)}
  return o;
}`,
  /** A loose leaf hops outward, turns over and stays there a while. `mid` is where the map laid it. */
  loose: /* glsl */ `uniform vec4 uDrafts[${MOST}];
vec3 tossed(vec3 at, vec3 mid){
  vec2 p = mid.xz; float own = fract(sin(dot(p, vec2(12.99, 78.23)))*4375.5), own2 = fract(own*17.3);
  ${EACH(`float a = since - d*0.055, hit = (1.0 - smoothstep(0.5*R, R, d))*smoothstep(0.1, 0.35, own2); if (a < 0.0 || hit <= 0.0) continue;
    float t = min(a/(0.45 + 0.6*own), 1.0), hop = 4.0*t*(1.0 - t), gone = t*(2.0 - t)*(1.0 - smoothstep(6.0, ${LASTS.toFixed(1)}, since));
    float yaw = gone*(own - 0.5)*9.0*hit, c = cos(yaw), s = sin(yaw), roll = hop*hit*(2.0 + 2.0*own2); vec3 q = at - mid;
    q.xz = mat2(c, -s, s, c)*q.xz; q.yz = mat2(cos(roll), -sin(roll), sin(roll), cos(roll))*q.yz;
    vec2 to = way*(0.35 + 0.9*own) + vec2(-way.y, way.x)*(own2 - 0.5)*0.7;
    mid.xz += to*gone*hit; mid.y += hop*hit*(0.12 + 0.34*own2); at = mid + q;`)}
  return at;
}`,
  /** One ring that runs over still water: which way it tips the surface, and how high its crest stands. */
  water: /* glsl */ `uniform vec4 uDrafts[${MOST}];
vec3 ringed(vec2 p){
  vec3 o = vec3(0.0);
  ${EACH(`if (since > 1.8) continue; float k = d - since*(2.6 + 0.5*R), fade = exp(-since*1.9)*(1.0 - smoothstep(1.2*R, 1.8*R, d));
    o += vec3(way*sin(k*9.0)*exp(-k*k*7.0), exp(-k*k*70.0))*fade;`)}
  return o;
}`,
};
