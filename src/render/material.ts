import * as THREE from 'three';

/** Uniforms shared by every material in the world. */
export const U = {
  uTime: { value: 0 },
  uNoise: { value: null as THREE.Texture | null },
  uHero: { value: new THREE.Vector3(0, 0, 0) },
  uGroundMap: { value: null as THREE.Texture | null },
  uGroundRect: { value: new THREE.Vector4() }, // minX, minZ, 1/width, 1/depth
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
};

export interface PatchOptions {
  wind?: 'leaf' | 'grass';
  /** Metres above ground over which props pick up ground colour, so they look settled in. */
  ground?: number;
  /** Light glowing through thin foliage. */
  translucent?: number;
  rim?: number;
  /** GLSL value in 0..1 that decides which leaves go first when a crown thins in front of the hero. */
  keep?: string;
  /** Trunks and boughs: see-through where they would hide the hero. */
  branch?: boolean;
  /** Extra GLSL run right after the base colour is known. */
  color?: string;
  /** Extra vertex declarations and body, run before wind. */
  vertexHead?: string;
  vertexBody?: string;
  fragHead?: string;
}

const WIND = /* glsl */ `
vec3 windOffset(vec3 wp, float amt, float phase){
  float g = texture2D(uNoise, wp.xz*0.018 + vec2(-uTime*0.022, uTime*0.012)).r;
  float gust = smoothstep(0.35, 0.8, g);
  float s = sin(uTime*1.7 + wp.x*0.55 + wp.z*0.4 + phase);
  float f = sin(uTime*5.1 + phase*7.0 + wp.x*2.0)*0.35;
  return vec3(-1.0, -0.12, 0.45) * amt * (gust*1.3 + s*0.35 + f*(0.3+gust));
}`;

/** Adds drifting canopy shade, wind, translucency and a painter's rim light to a standard material. */
export function patch<T extends THREE.MeshStandardMaterial>(mat: T, o: PatchOptions = {}): T {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    const wind = o.wind === 'leaf'
      ? `vec3 wo = windOffset(wp.xyz, aSway*0.16, aPhase); wp.xyz += wo; vKeep = aPhase/6.2832;`
      : o.wind === 'grass'
        ? `float bend = aSway*aSway; wp.xyz += windOffset(wp.xyz, bend*0.26, aPhase);
           vec2 away = wp.xz - uHero.xz; float hd = length(away);
           float push = (1.0 - smoothstep(0.25, 1.15, hd)) * aSway;
           wp.xz += away/max(hd,0.05)*push*0.38; wp.y -= push*0.22;`
        : '';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uHero;
        ${o.wind ? 'attribute float aSway; attribute float aPhase;' : ''}
        ${o.wind === 'leaf' ? 'varying float vKeep;' : ''}
        ${WIND} ${o.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertexBody ?? ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        ${wind}
        vWPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uTime; uniform sampler2D uNoise; uniform sampler2D uGroundMap; uniform vec4 uGroundRect; uniform vec3 uSunDir;
        ${o.wind === 'leaf' ? 'varying float vKeep;' : ''} ${o.wind === 'leaf' || o.branch ? 'uniform vec3 uHero;' : ''}
        ${o.fragHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.wind === 'leaf' || o.branch ? `{
          // foliage between the camera and the hero thins out leaf by leaf, and boughs turn into a fine screen
          vec3 h = uHero + vec3(0.0,1.0,0.0), ax = normalize(cameraPosition - h), rel = vWPos - h;
          float along = dot(rel, ax), off = length(rel - ax*along);
          float cut = (1.0 - smoothstep(1.3, 2.9, off))*smoothstep(0.6, 1.8, along)*0.97;
          if (cut > 0.0 && ${o.branch ? 'fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))) < cut*0.85' : `${o.keep ?? 'vKeep'} < cut`}) discard;
        }` : ''}
        ${o.color ?? ''}
        ${o.ground ? `{
          vec2 guv = (vWPos.xz - uGroundRect.xy) * uGroundRect.zw;
          vec4 gm = texture2D(uGroundMap, guv);
          float n = texture2D(uNoise, vWPos.xz*0.35).g;
          float k = (1.0 - smoothstep(0.0, ${o.ground.toFixed(2)}, vWPos.y - (gm.a*4.0-2.0) + (n-0.5)*0.35)) * step(-1.2, vWPos.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, gm.rgb*0.85, k*0.7);
        }` : ''}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        `getDirectionalLightInfo( directionalLight, directLight );
        {
          // slow cloud and canopy shade gives the big painterly light pools
          vec2 q = vWPos.xz - uSunDir.xz/uSunDir.y*vWPos.y;
          float c1 = texture2D(uNoise, q*0.013 + vec2(uTime*0.0016, -uTime*0.0011)).b;
          float c2 = texture2D(uNoise, q*0.055 + vec2(-uTime*0.0022, uTime*0.0013)).r;
          float shade = smoothstep(0.30, 0.62, c1*0.72 + c2*0.28);
          directLight.color *= mix(0.30, 1.12, shade);
        }`))
      .replace('#include <opaque_fragment>', `
        ${o.translucent ? `{
          vec3 V = normalize(cameraPosition - vWPos);
          float back = pow(clamp(dot(-V, uSunDir)*0.5 + 0.62, 0.0, 1.0), 2.0);
          outgoingLight += diffuseColor.rgb * vec3(1.25,0.72,0.36) * back * ${o.translucent.toFixed(2)};
        }` : ''}
        ${o.rim ? `{
          float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          outgoingLight += (diffuseColor.rgb*0.7+0.12) * vec3(1.0,0.80,0.66) * fr * smoothstep(-0.3,0.8,wn.y) * ${o.rim.toFixed(2)};
        }` : ''}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify(o);
  return mat;
}
