import * as THREE from 'three';

/**
 * Soft focus: what lies nearer or farther than one distance goes out of focus, as in a film camera. Only story scenes use it. While `soft`
 * is 0 it costs nothing, and its picture in memory is made the first time it is needed.
 */
export class Lens {
  /** How soft the rest of the picture is, 0 to 1, and the distance from the camera in metres that stays sharp. */
  soft = 0; sharp = 10;
  private out?: THREE.WebGLRenderTarget;
  readonly material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tColor: { value: null }, tDepth: { value: null }, uNF: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uSharp: { value: 10 }, uSize: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uNF, uTexel; uniform float uSharp, uSize;
float away(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNF.x*uNF.y/(uNF.y - d*(uNF.y - uNF.x)); }
float spread(float z){ return smoothstep(0.10, 0.80, abs(z - uSharp)/z)*uSize; } // radius in pixels of the disc one point turns into
void main(){
  float z = away(vUv), own = spread(z), sum = 1.0, turn = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))*0.6;
  vec3 col = texture2D(tColor, vUv).rgb;
  for (int i = 1; i < 44; i++) {
    float r = sqrt(float(i)/43.0)*uSize, a = float(i)*2.399963 + turn;
    vec2 uv = vUv + vec2(cos(a), sin(a))*r*uTexel;
    float q = away(uv), s = spread(q);
    if (q > z) s = min(s, own); // what lies behind never bleeds over a sharp edge in front of it
    float w = smoothstep(r - 1.0, r + 1.0, s);
    vec3 c = min(texture2D(tColor, uv).rgb, vec3(12.0));
    col += c*w; sum += w;
  }
  gl_FragColor = vec4(col/sum, 1.0);
}` });

  /** Draws `src` softened and returns the picture to go on with. */
  apply(src: THREE.WebGLRenderTarget, depth: THREE.Texture | null, cam: THREE.PerspectiveCamera, draw: (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void) {
    const { width: w, height: h } = src, u = this.material.uniforms;
    if (this.out?.width !== w || this.out.height !== h) { this.out?.dispose(); this.out = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); }
    u.tColor.value = src.texture; u.tDepth.value = depth;
    u.uNF.value.set(cam.near, cam.far); u.uTexel.value.set(1 / w, 1 / h);
    u.uSharp.value = this.sharp; u.uSize.value = this.soft * h * 0.013;
    draw(this.material, this.out);
    return this.out;
  }

  /** Gives the memory back once no scene plays. */
  rest() { this.out?.dispose(); this.out = undefined; }
}
