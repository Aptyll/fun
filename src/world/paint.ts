import * as THREE from 'three';

// Painted fire, smoke and scorched ground, shared by every effect in a fight. The atlas holds shape, heat and light, not colour
// (see tools/textures/make_fx.py), so one set of strokes serves ember orange, arcane violet and grey dust alike.

/** The atlas, filled in once it has loaded. Until then nothing covers anything. */
export const PAINT = { value: blank() as THREE.Texture };
function blank() { const t = new THREE.DataTexture(new Uint8Array([0, 0, 128, 255]), 1, 1); t.needsUpdate = true; return t; }

export function usePaint(t: THREE.Texture) {
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 1;
  PAINT.value = t;
}

/** Cells of the atlas, 8 across. */
export const CELLS = { burst: 0, burst2: 16, flame: 32, frames: 16 } as const;

/**
 * GLSL to read it. Needs `uniform sampler2D uPaint`.
 * `burn` turns heat into light: soot, deep red, full colour, bright, near white. Values are chosen for the game's film curve, which
 * bleaches anything much brighter, so fire keeps its colour on sunlit stone. `tint` is the full colour of the flame.
 */
export const PAINT_GLSL = /* glsl */ `
uniform sampler2D uPaint;
vec3 cell(float i, vec2 uv){ vec2 at = vec2(mod(i, 8.0), floor(i/8.0)); return texture2D(uPaint, vec2(at.x + clamp(uv.x, 0.01, 0.99), 8.0 - at.y - 1.0 + clamp(uv.y, 0.01, 0.99))/8.0).rgb; }
/** Frame k (0 to 1) of a strip that plays once, flowing from one drawing to the next. */
vec3 play(float first, float k, vec2 uv){ float f = clamp(k, 0.0, 0.999)*15.0; return mix(cell(first + floor(f), uv), cell(first + min(floor(f) + 1.0, 15.0), uv), fract(f)); }
/** The same for a strip that repeats. */
vec3 loop(float first, float t, vec2 uv){ float f = fract(t)*16.0; return mix(cell(first + floor(f), uv), cell(first + mod(floor(f) + 1.0, 16.0), uv), fract(f)); }
/** A tongue of the looping flame. Its foot frays into the ground instead of ending in a line. */
vec3 tongue(float t, vec2 uv){ vec3 d = loop(32.0, t, uv); float foot = smoothstep(0.03, 0.30, uv.y - 0.16*abs(uv.x*2.0-1.0)); return vec3(d.r*(0.52+0.48*smoothstep(1.0,0.25,uv.y))*mix(0.7,0.95,foot), d.g*foot, d.b); }
vec3 burn(float h, vec3 tint){
  vec3 deep = tint*tint*0.75 + tint*0.10, full = tint*1.6, hot = mix(tint, sqrt(tint), 0.72)*1.9, pale = mix(hot, vec3(2.7, 2.3, 1.7), 0.55);
  h = clamp(h, 0.0, 1.0)*4.0;
  return h < 1.0 ? mix(vec3(0.0), deep, h) : h < 2.0 ? mix(deep, full, h - 1.0) : h < 3.0 ? mix(full, hot, h - 2.0) : mix(hot, pale, h - 3.0);
}
`;
