import * as THREE from 'three';
import { DRAFT, DRAFTS } from './draft';
import { perLand } from '../world/land';

/** Uniforms shared by every material in the world. */
export const U = {
  uTime: { value: 0 },
  uNoise: { value: null as THREE.Texture | null },
  uHero: { value: new THREE.Vector3(0, 0, 0) },
  uShade: { value: 0 }, // 1: the hero is a dark figure with a lit edge, for a scene where something small has to be the brightest
  uFoes: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, // enemies to keep in view, and how much: see enemies/reveal.ts
  uGroundMap: { value: null as THREE.Texture | null },
  uGroundRect: { value: new THREE.Vector4() }, // minX, minZ, 1/width, 1/depth
  uSunMap: { value: null as THREE.Texture | null },
  uSunRect: { value: new THREE.Vector4() }, // minX, minZ, 1/width, 1/depth
  uGlowMap: { value: null as THREE.Texture | null }, // coloured light pools, same rectangle as uSunMap; null on maps without any
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uPathMap: { value: null as THREE.Texture | null }, // distance to paving in metres, same rectangle as uGroundMap
  uGroundTex: { value: null as THREE.Texture | null },
  uCharge: { value: 0 }, // teleporter gathering for a jump, 0 to 1
  uRest: { value: 0 }, // how far the teleporter has dimmed itself, 0 to 1: it still works
  uThrough: { value: new THREE.Color() }, // set per map, see Mood in src/maps/map.ts
  uRimTint: { value: new THREE.Color() },
  uEdgeDir: { value: new THREE.Vector3() },
  uSnowTint: { value: new THREE.Color(0.47, 0.50, 0.60) },
  uSoilMean: { value: 0.19 }, // average brightness of the ground texture
  uPad: { value: new THREE.Vector3() }, // the teleporter, warm enough to melt snow
  uTracks: { value: null as THREE.Texture | null }, // footprints, see src/world/tracks.ts
  uTrackRect: { value: new THREE.Vector4() },
  uEnvTint: { value: new THREE.Color(1, 1, 1) },
  uEdge: { value: new THREE.Color() },
  uEdgeBack: { value: new THREE.Color() },
  uAirlit: { value: new THREE.Color(1, 1, 1) },
  uEmber: { value: new THREE.Color(0, 0, 0) },
  uLantern: { value: new THREE.Color(0, 0, 0) },
  uLit: { value: new THREE.Vector3(-999, 1, 1) }, // the lanterns' baked light: brightness west and east of a line, whose x comes first
  uFlame: { value: new THREE.Vector4(0, 0, 0, 0.05) }, // one light that scenes move about: place, and how fast it fades with distance
  uFlameCol: { value: new THREE.Color(0, 0, 0) },
  uThin: { value: 1 }, // how wide a gap foliage opens in front of the hero; scenes with a low camera need less
  uHush: { value: 1 }, // everything on a map that glows by itself: 1 as usual, 0 out
  uKindle: { value: new THREE.Vector4(0, 0, 0, 0) }, // crystals catching light from a point: x, z, how far it has spread, strength
  uLife: { value: 1 }, // the hero's own fire
  uWind: { value: new THREE.Vector2() }, // extra wind from the weather: strength 0 to 1, and how far it has blown
  uRain: { value: 0 },
  uWet: { value: 0 },
  uGleam: { value: new THREE.Color() }, // sky seen in wet stone
  uFog: { value: 0 },
  uFront: { value: new THREE.Vector4(0, 0, 0, 0) }, // a village's light: the lamp's x and z, how far its light has come, and how brightly its edge burns. See src/village
  uAsleepSun: { value: new THREE.Color(1, 1, 1) }, // what is left of sun and sky where that light has not come yet
  uAsleepSky: { value: new THREE.Color(1, 1, 1) },
  uEvening: { value: 0 }, // 0 to 1: how blue sun and sky are away from the lamp once it is lit, so that its light has something to be warm against
  uFade: { value: 0 }, // how much colour is lost there, 0 to 1
  uMurk: { value: 0 }, // mist lying there, see src/render/mist.ts
  uVeil: { value: 0 }, // thinner, lower mist over a whole map: in caves and on some nights
  uLull: { value: 0 }, // 1 while a village sleeps, even close to its lamp: white things keep back then, so the first lit window is the brightest
  uFirst: { value: new THREE.Vector4(0, 0, -1, 0) }, // the house whose windows light before the rest: x, z, radius, how brightly
  uShut: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)) }, // houses whose windows stay dark although the light has come: x, z, radius
  uLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, // the great lamp's flame: place and strength. Worked out here and not by a real light, so that it can cast shadows
  uLampMap: { value: null as THREE.Texture | null }, // what its light meets on the way out: see village/lamplight.ts
  uLampRect: { value: new THREE.Vector4(0, 0, 1, 0) }, // minX, minZ, 1/width, and how high the ground lies at the lamp
  uDrafts: DRAFTS, // strong moves that grass, leaves and water still feel, see draft.ts
  uQuakes: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, -999)) }, // heavy blows the paving still feels: x, z, how far, when. See src/world/quake.ts
  uCover: { value: 0 }, // 1 while edges are smoothed by several samples per pixel, which also lets things turn see-through without dots
};

/** Set before a map's materials are first drawn: only maps with a village pay for its light. */
export const WITH = { village: false };

/** What belongs to the land being shown, and is swapped as a whole when the hero crosses into another. The rest goes with the hero, the clock or the picture. */
const LOCAL = [
  'uGroundMap', 'uGroundRect', 'uSunMap', 'uSunRect', 'uGlowMap', 'uSunDir', 'uPathMap', 'uGroundTex', 'uThrough', 'uRimTint', 'uEdgeDir', 'uSoilMean', 'uPad', 'uTracks', 'uTrackRect', 'uEnvTint',
  'uEdge', 'uEdgeBack', 'uAirlit', 'uEmber', 'uLantern', 'uLit', 'uFlame', 'uFlameCol', 'uHush', 'uRest', 'uKindle', 'uWind', 'uRain', 'uWet', 'uGleam', 'uFog', 'uFront', 'uAsleepSun', 'uAsleepSky', 'uFade', 'uMurk', 'uLull', 'uEvening', 'uVeil', 'uFirst', 'uShut', 'uLamp', 'uLampMap', 'uLampRect',
] as const satisfies (keyof typeof U)[];
const START = LOCAL.map((k) => copy(U[k].value));
function copy(v: unknown): unknown { return Array.isArray(v) ? v.map(copy) : v instanceof THREE.Vector2 || v instanceof THREE.Vector3 || v instanceof THREE.Vector4 || v instanceof THREE.Color ? v.clone() : v; }
perLand(() => LOCAL.map((k) => U[k].value as unknown), (v) => LOCAL.forEach((k, i) => { (U[k] as { value: unknown }).value = v[i]; }), () => START.map(copy));
perLand(() => WITH.village, (v) => { WITH.village = v; }, () => false);

export interface PatchOptions {
  wind?: 'leaf' | 'grass';
  /** Small and lying loose, such as a fallen leaf: strong moves toss it about. */
  loose?: boolean;
  /** Metres above ground over which props pick up ground colour, so they look settled in. */
  ground?: number;
  /** Light glowing through thin foliage. */
  translucent?: number;
  rim?: number;
  /** Keeps a character readable: never fully in shade, with a bright edge on the side away from the camera. */
  hero?: boolean;
  /** Least share of sun it ever gets, 0 to 1, so small things stay visible in deep shade. */
  lit?: number;
  /** Scenery out in the canyon, beyond the placed sun pools: lit by broad drifting cloud shade, dimmer the deeper it lies. */
  open?: boolean;
  /** Close enough to a village to sleep and wake with it, although it is `open`. */
  joined?: boolean;
  /** GLSL value in 0..1 that decides which leaves go first when a crown thins in front of the hero. */
  keep?: string;
  /** What glows are windows and lanterns of a village, so they are dark until its light reaches them. */
  hearth?: boolean;
  /** Share of its own colour it holds on to while its village sleeps, 0 to 1. */
  keeps?: number;
  /** Its picture fades towards this plain colour, and its relief flattens, by half where the model's second UV map says 1: a large thing needs a side where the eye can rest. */
  calm?: THREE.Color;
  /** Trunks and boughs: see-through where they would hide the hero. */
  branch?: boolean;
  /** Like `branch`, but only for what rises above head height, such as pillars: low stone hides nobody. */
  tall?: boolean;
  /** Pure black paint stays pure black: no sky, rim or highlight gives away its shape. */
  abyss?: boolean;
  /** Mostly out of sight behind the ground, so its depth is not worth laying down first: see first.ts. */
  sunk?: boolean;
  /** Settled snow on everything that faces the sky: 0 none, 1 only sheer sides stay bare. */
  snow?: number;
  /** GLSL that may change `normal`, `roughnessFactor`, `metalnessFactor` and `totalEmissiveRadiance`. `snowK` says how snowy this spot is. */
  surface?: string;
  /** Extra GLSL run right after the base colour is known. May set `snowK` to give a spot the look of snow. */
  color?: string;
  /** Extra GLSL run once `normal` and all lighting are known; may add to `outgoingLight`. */
  late?: string;
  /** Extra vertex declarations and body, run before wind. */
  vertexHead?: string;
  vertexBody?: string;
  fragHead?: string;
}

/** A separate copy of a patched material, for one thing whose glow or colour changes by itself. */
export function twin<T extends THREE.Material>(m: T): T {
  const k = m.clone();
  k.onBeforeCompile = m.onBeforeCompile; k.customProgramCacheKey = m.customProgramCacheKey;
  return k;
}
/** Snow or not, by how much a surface faces up, ragged at the border. Adds a thin shade under the edge so the cover looks thick. */
const settle = (amount: number, far = false) => /* glsl */ `{
  float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y;
  float r1 = texture2D(uNoise, vWPos.xz*0.21 + vWPos.y*0.07).r, r2 = texture2D(uNoise, vWPos.xz*1.1 + vWPos.y*0.5).g;
  ${far ? `// far rock has big flat faces: break the cover into drifts and streaks so it never fills one face edge to edge
  float r3 = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y*0.35)*0.16).b, r4 = texture2D(uNoise, vWPos.xz*0.45 + vWPos.y*0.6).r;
  r1 = mix(r1, r3, 0.6) + (r4 - 0.5)*2.4 + (r3 - 0.5)*1.6;` : ''}
  float s = up + (r1-0.5)*0.55 + (r2-0.5)*0.40, a = ${(1.12 - 0.78 * amount).toFixed(3)} + 0.9*(1.0 - smoothstep(2.7, 4.3, length(vWPos.xz - uPad.xz)));
  snowK = smoothstep(a, a + 0.10, s);
  diffuseColor.rgb *= 1.0 - 0.5*smoothstep(a - 0.22, a, s)*(1.0 - snowK);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSnowTint*(0.90 + 0.2*r2), snowK);
}`;

export const WIND = /* glsl */ `
vec3 windOffset(vec3 wp, float amt, float phase){
  float g = texture2D(uNoise, wp.xz*0.018 + vec2(-0.022, 0.012)*(uTime + uWind.y)).r;
  float gust = smoothstep(0.35, 0.8, g);
  float s = sin(uTime*1.7 + wp.x*0.55 + wp.z*0.4 + phase);
  float f = sin(uTime*5.1 + phase*7.0 + wp.x*2.0)*0.35;
  return vec3(-1.0, -0.12, 0.45) * amt * (gust*1.3*(1.0+uWind.x) + uWind.x*0.7 + s*0.35 + f*(0.3+gust+uWind.x*0.8));
}`;

/**
 * three works out every lamp and the sun for every pixel, near or not, facing or not. What adds nothing is skipped here:
 * lamps out of reach, and the sun with its five shadow reads on faces turned away from it. The result is the same to the last bit.
 */
const SKIP_DARK = (() => {
  const src = THREE.ShaderChunk.lights_fragment_begin, call = 'RE_Direct( directLight,', sun = src.indexOf('getDirectionalLightInfo(');
  const at = src.indexOf(call, src.indexOf('getPointLightInfo(')), end = src.indexOf(call, sun), shade = src.slice(sun, end), asks = '( directLight.visible && receiveShadow )';
  if (at < 0 || at > sun || end < 0 || !shade.includes(asks)) return src; // three has changed: slower, but still right
  // the test for reach comes before the square roots and powers that fading a lamp takes
  const lamps = src.slice(0, at).replace('getPointLightInfo( pointLight,', 'directLight.visible = false; if ( reaches( pointLight.position - geometryPosition, pointLight.distance ) ) getPointLightInfo( pointLight,');
  return `${lamps}if ( directLight.visible ) ${src.slice(at, sun)}${shade.replace(asks, '( facing && receiveShadow )')}if ( facing && directLight.color != vec3( 0.0 ) ) ${src.slice(end)}`;
})();

/** The five shadow reads sit on a disc that is turned for every pixel. three works out each angle again; turning the whole disc once gives the same places. */
const SHADOW_READS = (() => {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment, from = src.indexOf('float getShadow( sampler2DShadow'), to = src.indexOf('SHADOWMAP_TYPE_VSM', from);
  const phi = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', part = src.slice(from, to);
  if (from < 0 || to < 0 || !part.includes(phi)) return src;
  const spot = (_: string, k: string) => { const r = Math.sqrt((+k + 0.5) / 5), a = +k * 2.399963229728653; return `turn * vec2( ${(Math.cos(a) * r).toFixed(9)}, ${(Math.sin(a) * r).toFixed(9)} )`; };
  return src.slice(0, from) + part.replace(phi, `${phi} vec2 way = vec2( cos( phi ), sin( phi ) ); mat2 turn = mat2( way.x, way.y, - way.y, way.x );`).replace(/vogelDiskSample\( (\d), 5, phi \)/g, spot) + src.slice(to);
})();

/** Adds drifting canopy shade, wind, translucency and a painter's rim light to a standard material. */
export function patch<T extends THREE.MeshStandardMaterial>(mat: T, o: PatchOptions = {}): T {
  if (o.branch || o.tall) mat.alphaToCoverage = true;
  // solid as modelled, so its depth can be laid down first: see first.ts. 'far' means except where it opens up in front of the hero
  const cut = [o.color, o.surface, o.late].some((s) => s?.includes('discard'));
  const crown = o.wind === 'leaf' && mat.alphaTest > 0 && mat.map;
  mat.userData.hides = crown ? 'crown' : o.wind || o.loose || o.vertexBody || cut || o.sunk || mat.alphaTest > 0 || mat.transparent ? undefined : o.branch || o.tall ? 'far' : 'all';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    const lit = U.uGlowMap.value !== null, village = WITH.village && (!o.open || o.joined), solid = o.branch || o.tall, thins = o.wind === 'leaf' || solid;
    const wind = o.wind === 'leaf'
      ? `vec3 wo = windOffset(wp.xyz, aSway*0.16, aPhase); wp.xyz += wo; vKeep = aPhase/6.2832;`
      : o.wind === 'grass'
        ? `float bend = aSway*aSway; wp.xyz += windOffset(wp.xyz, bend*0.26, aPhase);
           vec2 away = wp.xz - uHero.xz; float hd = length(away);
           float push = (1.0 - smoothstep(0.25, 1.15, hd)) * aSway;
           wp.xz += away/max(hd,0.05)*push*0.38; wp.y -= push*0.22;
           wp.xyz += swept(wp.xz, aSway, fract(aPhase*0.7));`
        : '';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uHero; uniform vec2 uWind;
        ${o.wind ? 'attribute float aSway; attribute float aPhase;' : ''}
        ${o.wind === 'leaf' ? 'varying float vKeep;' : ''}
        ${o.calm ? 'attribute vec2 uv1; varying float vCalm;' : ''}
        ${WIND} ${o.wind === 'grass' ? DRAFT.grass : o.loose ? DRAFT.loose : ''} ${o.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.calm ? 'vCalm = uv1.x;' : ''}${o.vertexBody ?? ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        #ifdef USE_BATCHING
          wp = batchingMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        ${wind}
        ${o.loose ? 'wp.xyz = tossed(wp.xyz, (modelMatrix*instanceMatrix*vec4(0.0, 0.0, 0.0, 1.0)).xyz);' : ''}
        vWPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    if (o.loose) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); // a leaf shows light on both sides while it turns over
    if (o.calm) sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\n        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${o.calm.toArray().map((v) => v.toFixed(3)).join(', ')}), 0.5*vCalm);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*(1.0 - 0.5*vCalm);'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <shadowmap_pars_fragment>', SHADOW_READS)
      .replace('#include <common>', `#include <common>
        bool reaches(vec3 to, float reach){ return reach <= 0.0 || dot(to, to) < reach*reach; }
        varying vec3 vWPos; uniform float uTime, uWet; uniform sampler2D uNoise; uniform sampler2D uGroundMap; uniform vec4 uGroundRect; uniform vec3 uSunDir;
        uniform sampler2D uSunMap; uniform vec4 uSunRect; uniform vec3 uHero, uThrough, uRimTint, uEdgeDir, uSnowTint, uPad, uEnvTint, uEdge, uEdgeBack, uEmber, uLantern, uGleam, uLit, uFlameCol; uniform vec4 uFlame, uKindle; uniform float uShade, uSoilMean, uHush, uThin, uLife, uCover; float sunlit = 1.0, seen = 1.0, opened = 0.0; float snowK = 0.0, wetUp = 0.0, wetPool = 0.0;
        ${lit ? 'uniform sampler2D uGlowMap;' : ''}
        ${village ? 'uniform sampler2D uLampMap; uniform vec4 uLamp, uFront; uniform vec4 uLampRect; uniform vec3 uAsleepSun, uAsleepSky; uniform float uFade, uLull, uEvening; float woke = 1.0, kept = 1.0, cool = 0.0, inside = 99.0;' : ''}
        ${village && o.hearth ? 'uniform vec4 uShut[4], uFirst;' : ''}
        ${o.wind === 'leaf' ? 'varying float vKeep;' : ''}
        ${thins ? 'uniform vec4 uFoes[4];' : ''}
        ${o.calm ? 'varying float vCalm;' : ''}
        ${o.fragHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${thins ? `{
          // foliage between the camera and the hero thins out leaf by leaf, and boughs turn into a fine screen
          vec3 h = uHero + vec3(0.0,1.0,0.0), ax = normalize(cameraPosition - h), rel = vWPos - h;
          float along = dot(rel, ax), off = length(rel - ax*along);
          float cut = (1.0 - smoothstep(2.0, 2.9, off/uThin))*smoothstep(0.6, 1.8, along)*0.98;
          for (int i = 0; i < 4; i++) if (uFoes[i].w > 0.0) { // and, in a smaller circle, in front of enemies on the hunt
            rel = vWPos - uFoes[i].xyz; ax = normalize(cameraPosition - uFoes[i].xyz); along = dot(rel, ax);
            cut = max(cut, (1.0 - smoothstep(1.7, 2.4, length(rel - ax*along)))*smoothstep(0.6, 1.5, along)*0.98*uFoes[i].w);
          }
          ${o.tall ? 'if (cut > 0.0) cut *= smoothstep(1.1, 1.7, vWPos.y - (texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).a*4.0 - 2.0));' : ''}
          opened = cut;
          ${solid ? `if (cut > 0.0) {
            // with several samples per pixel some of them are left out, which reads as smooth glass; without, whole pixels go
            float grain = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
            if (uCover > 0.5) { // four samples know only quarters: an opened body rests on exactly one of them, and only its edge is dithered
              float k = smoothstep(0.0, 0.7, cut); seen = 1.0 - 0.73*k + (grain - 0.5)*0.25*min(1.0, 5.0*k*(1.0 - k)); }
            else if (grain < cut*0.85) discard;
          }` : `if (cut > 0.0 && ${o.keep ?? 'vKeep'} < smoothstep(0.0, 0.6, cut - (1.0 - cut)*2.6*smoothstep(0.38, 0.62, texture2D(uNoise, (vWPos.xz + vWPos.y*0.6)*0.07).r))) discard; // the last leaves go early, or they drift across the hero's face; the rim is ragged, or it is a porthole`}
        }` : ''}
        ${o.color ?? ''}
        ${o.ground ? `{
          vec2 guv = (vWPos.xz - uGroundRect.xy) * uGroundRect.zw;
          vec4 gm = texture2D(uGroundMap, guv);
          float n = texture2D(uNoise, vWPos.xz*0.35).g;
          float k = (1.0 - smoothstep(0.0, ${o.ground.toFixed(2)}, vWPos.y - (gm.a*4.0-2.0) + (n-0.5)*0.35)) * step(-1.2, vWPos.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, gm.rgb*0.85, k*0.7);
        }` : ''}
        ${o.snow ? settle(o.snow, o.open) : ''}
        ${village ? `{
          // metres behind the edge of the village's light, which is ragged like the edge of a pool of sun
          // It touches the ground first and climbs from there: walls, windows, roofs and crowns, one after the other
          inside = uFront.z - length(vWPos.xz - uFront.xy) - (texture2D(uNoise, vWPos.xz*0.09).r - 0.5)*3.0 - clamp(vWPos.y, 0.0, 9.0)*0.6;
          woke = smoothstep(0.0, 2.8, inside);
          cool = uEvening*woke*smoothstep(5.0, 17.0, length(vWPos.xz - uLamp.xz) + (texture2D(uNoise, vWPos.xz*0.05).g - 0.5)*7.0);
          kept = woke*(1.0 - 0.70*cool); // how much of sun and sky is the map's own
          ${o.hero ? '' : `diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15))*vec3(0.74, 1.0, 1.30), uFade*(1.0 - woke)*${(1 - (o.keeps ?? 0)).toFixed(2)});\n${o.hearth || o.hero || (o.ground && !o.wind) ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15))*vec3(0.70, 0.84, 1.50), 0.62*cool*(1.0 - smoothstep(0.35, 0.8, vWPos.y - (texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).a*4.0 - 2.0))));'}\n          diffuseColor.rgb *= 1.0 - 0.52*uLull*smoothstep(0.42, 0.68, dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15)));`}
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${o.snow || o.surface ? `
          normal = normalize(mix(normal, nonPerturbedNormal, snowK*0.75));
          roughnessFactor = mix(roughnessFactor, 0.78, snowK);
          metalnessFactor *= 1.0 - snowK;
          totalEmissiveRadiance *= 1.0 - 0.95*snowK;` : ''}
        ${o.abyss ? '{ float own = smoothstep(0.02, 0.2, max(totalEmissiveRadiance.r, totalEmissiveRadiance.g)); totalEmissiveRadiance *= uLife; diffuseColor.rgb *= mix(1.0, uLife, own*0.9); }' : ''}
        ${o.surface ?? ''}
        ${village && o.hearth ? `{
          float on = smoothstep(0.2, 1.6, inside)*(1.0 + 0.7*exp(-max(inside, 0.0)*0.35)); // each flares a little as it catches
          if (length(vWPos.xz - uFirst.xy) < uFirst.z) on = max(on, uFirst.w);
          for (int i = 0; i < 4; i++) if (length(vWPos.xz - uShut[i].xy) < uShut[i].z) on = 0.0;
          // no two windows burn in quite the same amber
          float own = texture2D(uNoise, vWPos.xz*0.05 + vWPos.y*0.03).g;
          totalEmissiveRadiance *= on*mix(vec3(0.62, 0.48, 0.36), vec3(1.18, 1.02, 0.88), smoothstep(0.3, 0.7, own));
        }` : ''}`)
      .replace('#include <lights_physical_fragment>', `${o.open || o.abyss ? '' : `if (uWet > 0.0) {
          // rain darkens what it soaks and leaves a sheen on what faces up${o.wind ? '' : ', with standing water in the low spots'}
          float up = smoothstep(0.25, 0.9, inverseTransformDirection(normal, viewMatrix).y);
          diffuseColor.rgb *= 1.0 - uWet*(0.12 + 0.24*up);
          ${o.wind ? 'roughnessFactor = mix(roughnessFactor, 0.55, uWet*up*0.6);' : `
          float pool = ${o.ground ? '0.0' : 'smoothstep(0.55, 0.62, texture2D(uNoise, vWPos.xz*0.13, 1.5).g*0.8 + texture2D(uNoise, vWPos.zx*0.31, 1.5).r*0.2) * up * uWet'};
          roughnessFactor = mix(mix(roughnessFactor, 0.42, uWet*up*0.8), 0.10, pool*0.9);
          normal = normalize(mix(normal, normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), pool*0.8));
          diffuseColor.rgb *= 1.0 - 0.45*pool;
          wetUp = up*uWet; wetPool = pool;`}
        }`}
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_begin>', SKIP_DARK.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        `getDirectionalLightInfo( directionalLight, directLight );
        bool facing = dot( geometryNormal, directLight.direction ) > 0.0;
        {
          // placed pools of sun, followed up the light direction so crowns and ground agree; slow drift keeps the edges alive
          vec2 q = vWPos.xz - uSunDir.xz/uSunDir.y*vWPos.y;
          float drift = texture2D(uNoise, q*0.055 + vec2(-uTime*0.0022, uTime*0.0013)).r - 0.5;
          sunlit = ${o.open ? `mix(0.22, 0.80, smoothstep(0.32, 0.62, texture2D(uNoise, q*0.013 + vec2(uTime*0.0016, -uTime*0.0011)).b*0.75 + drift*0.3 + 0.12))*mix(0.55, 1.0, smoothstep(-55.0, -6.0, vWPos.y))`
            : 'smoothstep(0.12, 0.80, texture2D(uSunMap, (q - uSunRect.xy)*uSunRect.zw).r + drift*0.45)'};
          ${o.hero ? 'sunlit = max(sunlit, 0.62);' : `vec2 toHero = vWPos.xz - uHero.xz;
          sunlit = max(sunlit, 0.42*exp(-dot(toHero, toHero)*0.16)); // the hero carries a little light into the shade`}
          ${o.lit ? `sunlit = max(sunlit, ${o.lit.toFixed(2)});` : ''}
          directLight.color *= mix(0.06, 1.25, sunlit)${o.hero ? '*1.3' : ''};
          ${village ? `directLight.color *= mix(uAsleepSun, vec3(1.0), ${o.hero ? 'max(woke, 0.4)' : 'kept'})${o.hero ? '' : '*(1.0 - 0.40*cool)'};` : ''}
        }`))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // canopy that hides the sun hides part of the sky too
        reflectedLight.indirectDiffuse *= mix(0.52, 1.0, sunlit);
        reflectedLight.indirectSpecular *= mix(0.45, 1.0, sunlit) * uEnvTint;
        ${village ? `reflectedLight.indirectDiffuse *= mix(uAsleepSky, vec3(1.0), kept)*(1.0 - 0.32*cool); reflectedLight.indirectSpecular *= mix(uAsleepSky, vec3(1.0), kept)*(1.0 - 0.32*cool);` : ''}
        if (uEmber.r + uLantern.r + uFlameCol.r > 0.0) {
          // after dark: the hero's own warmth, and the baked lanterns, both soft and without shadows
          vec3 near = uHero + vec3(0.0, 1.1, 0.0) - vWPos, wn = inverseTransformDirection(normal, viewMatrix);
          float facing = 0.45 + 0.55*max(0.0, dot(wn, normalize(near)));
          vec3 warm = uEmber * uLife * exp(-dot(near, near)*0.055) * facing;
          vec3 to = uFlame.xyz - vWPos; float far2 = dot(to, to);
          warm += uFlameCol * (0.3 + 0.7*max(0.0, dot(wn, to/sqrt(far2 + 0.01)))) / (1.0 + far2*uFlame.w) * exp(-far2*uFlame.w*0.12);
          ${o.open ? '' : `warm += uLantern * ${village ? 'woke * ' : ''}texture2D(uSunMap, (vWPos.xz - uSunRect.xy)*uSunRect.zw).g * mix(uLit.y, uLit.z, smoothstep(uLit.x - 0.8, uLit.x + 0.8, vWPos.x)) * (0.6 + 0.4*wn.y) * exp(-abs(vWPos.y - 1.0)*0.22);`}
          reflectedLight.indirectDiffuse += diffuseColor.rgb * warm;
        }
        ${village ? `if (uLamp.w > 0.0) {
          // the great lamp: what stands in its way throws a long soft shadow outward, and light that passes through a house lies on the ground behind it
          vec3 to = uLamp.xyz - vWPos, wn = inverseTransformDirection(normal, viewMatrix); float d = length(to);
          vec4 met = texture2D(uLampMap, (vWPos.xz + normalize(to.xz + 1e-4)*0.7 - uLampRect.xy)*uLampRect.z);
          float above = met.a*16.0 - 4.0, free = mix(met.r, 1.0, smoothstep(above - 0.5, above + 0.5, vWPos.y));
          float ends = clamp(1.0 - pow(d/30.0, 4.0), 0.0, 1.0), facing = max(0.0, dot(wn, to/d)*0.88 + 0.12);
          float drawn = texture2D(uLampMap, (vWPos.xz - uLampRect.xy)*uLampRect.z).g*(1.0 - smoothstep(uLampRect.w + 1.6, uLampRect.w + 3.2, vWPos.y))*(0.3 + 0.7*max(0.0, wn.y));
          reflectedLight.indirectDiffuse += diffuseColor.rgb*uLamp.w*(vec3(1.0, 0.52, 0.2)*92.0*free*facing*ends*ends*(1.0 - 0.60*cool)/pow(d, 1.9) + vec3(1.0, 0.40, 0.09)*1.6*drawn*drawn*woke);
        }` : ''}
        ${lit ? `{
          // light pools: read a step along the normal, so the side facing a pool is the bright one
          vec3 gn = inverseTransformDirection(normal, viewMatrix);
          vec3 pool = texture2D(uGlowMap, (vWPos.xz + gn.xz*0.9 - uSunRect.xy)*uSunRect.zw).rgb;
          float over = vWPos.y - (texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw).a*4.0 - 2.0);
          reflectedLight.indirectDiffuse += material.diffuseColor * pool * uHush * ${village ? 'woke * ' : ''}(1.0 - smoothstep(0.4, 4.5, over)) * smoothstep(-6.0, -0.5, over);
        }` : ''}`)
      .replace('#include <opaque_fragment>', `
        ${o.late ?? ''}
        ${village ? 'if (uFront.w > 0.0) outgoingLight += (diffuseColor.rgb*1.6 + 0.02)*vec3(1.0, 0.50, 0.16)*uFront.w*exp(-(inside - 1.1)*(inside - 1.1)*0.5625);' : ''}
        ${o.open || o.abyss || o.wind ? '' : `if (wetUp > 0.0) {
          // the bright band of sky over the mist, caught stone by stone as each one tips a little differently
          vec3 R = reflect(normalize(vWPos - cameraPosition), inverseTransformDirection(normal, viewMatrix));
          float band = pow(clamp(dot(R, vec3(0.12, 0.70, -0.70)), 0.0, 1.0), 26.0), cloud = texture2D(uNoise, vWPos.xz*0.05 + R.xz*0.4 + vec2(uTime*0.004, 0.0)).r;
          outgoingLight += uGleam * (band*wetUp*0.16 + wetPool*(0.05 + 0.22*smoothstep(0.35, 0.75, cloud))) * mix(0.55, 1.0, sunlit);
        }`}
        ${o.translucent ? `{
          vec3 V = normalize(cameraPosition - vWPos);
          float back = pow(clamp(dot(-V, uSunDir)*0.5 + 0.62, 0.0, 1.0), 2.0);
          outgoingLight += diffuseColor.rgb * uThrough * back ${village ? '* mix(uAsleepSun, vec3(1.0), woke) ' : ''}* ${o.translucent.toFixed(2)};
        }` : ''}
        ${o.rim ? `{
          float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          outgoingLight += (diffuseColor.rgb*0.7+0.12) * uRimTint ${village ? '* mix(uAsleepSky, vec3(1.0), woke) ' : ''}* fr * smoothstep(-0.3,0.8,wn.y) * ${o.rim.toFixed(2)};
        }` : ''}
        ${o.wind === 'leaf' ? `{
          // the few leaves left over an opened view come from inside the crown: lifted to their own colour, or they look like black specks
          #if NUM_DIR_LIGHTS > 0
            vec3 day = min(vec3(1.0), directionalLights[0].color/4.2)${village ? '*mix(uAsleepSun, vec3(1.0), woke)' : ''}; // by moonlight they stay as dim as the rest
            outgoingLight = max(outgoingLight, diffuseColor.rgb*day*(0.34/max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.02)))*0.5*smoothstep(0.1, 0.6, opened));
          #endif
          // crowns between the camera and the hero fall into shade: they frame the picture and never outshine what happens behind them
          vec2 back = cameraPosition.xz - uHero.xz, off = vWPos.xz - uHero.xz;
          float near = smoothstep(3.0, 9.0, dot(off, back)/max(length(back), 0.01))*smoothstep(1.6, 3.4, vWPos.y - uHero.y)*smoothstep(5.0, 9.0, cameraPosition.y - uHero.y);
          near *= smoothstep(0.02, 0.22, dot(outgoingLight, vec3(0.30, 0.59, 0.11))); // what is dim already stays as it is
          outgoingLight *= mix(vec3(1.0), vec3(0.50, 0.46, 0.56), near);
        }` : ''}
        ${o.hero ? `{
          // his shaded side never sinks below a share of its own colour, so the cape stays red with the sun behind it; folds still show, and light is untouched
          const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
          float has = dot(outgoingLight, LUM) / max(dot(diffuseColor.rgb, LUM), 0.004), turned = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * max(0.0, 0.85*(0.35 + 0.65*turned*turned) - has) * 0.8;
        }` : ''}
        ${o.hero ? `{
          // sun-side edge in warm light, a faint violet one opposite
          float e = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          float side = dot(wn, uEdgeDir);
          outgoingLight += (diffuseColor.rgb*1.05+0.05) * (uEdge*pow(e, 2.6)*smoothstep(0.05,0.55,side) + uEdgeBack*pow(e, 2.4)*smoothstep(0.1,0.8,-wn.x));
          outgoingLight *= 1.0 - 0.95*uShade*(1.0 - smoothstep(0.55, 1.0, e));
        }` : ''}
        ${o.snow || o.surface ? `{
          // snow throws back more of the light that falls straight on it, from sun or lamp. Its shade is left as painted
          outgoingLight += reflectedLight.directDiffuse*0.24*snowK;
          // single crystals catching the sun as the view moves, some warm and some cold
          vec3 cell = floor(vWPos*34.0);
          float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719)))*43758.5453);
          float turn = dot(normalize(cameraPosition - vWPos), vec3(41.0, 17.0, 29.0)) + h*40.0;
          outgoingLight += mix(vec3(1.0,0.86,0.68), vec3(0.72,0.92,1.30), step(0.991, h))*step(0.984, h)*pow(max(0.0, sin(turn)), 14.0)*snowK*sunlit*4.5;
        }` : ''}
        ${o.abyss ? 'outgoingLight = mix(totalEmissiveRadiance, outgoingLight, smoothstep(0.002, 0.012, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));' : ''}
        ${solid ? `diffuseColor.a = ${mat.alphaTest > 0 ? 'diffuseColor.a' : '1.0'}*seen;` : ''}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify(o) + (U.uGlowMap.value ? '+pools' : '') + (WITH.village ? '+village' : '');
  return mat;
}
