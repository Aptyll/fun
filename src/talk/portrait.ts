import * as THREE from 'three';
import { U } from '../render/material';

/** Whoever can be painted. */
export interface Sitter {
  readonly pos: THREE.Vector3; readonly root: THREE.Object3D;
  /** Metres by which they are lower than when they stand, such as on a bench. */ readonly sunk?: number;
  /** Middle of their face in the world, and how tall their head is, for whoever is built like a person. */
  readonly likeness?: { at: THREE.Vector3; size: number } | null;
  /** `portrait`: how far below the middle of the face the picture is centred, and how much it shows, in heads. Without a face: both as shares of the height. */
  readonly def: { height: number; portrait?: { up?: number; show?: number; turn?: number } };
}

const LAYER = 20; // only lights and the one being painted are in it
const EXPOSURE = 0.62;
const HEADS = 2.3; // how many of their heads the picture is tall
const EVERY = 1000 / 30; // ms between pictures

const COPY = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform float uExposure; uniform vec3 uLow, uHigh;
vec3 film(vec3 x){ x=max(vec3(0.),x); return (x*(2.35*x+0.06))/(x*(2.2*x+0.62)+0.16); }
void main(){
  vec4 s = texture2D(tSrc, vUv);
  vec2 q = vUv - vec2(0.42, 0.62);
  vec3 back = mix(uHigh, uLow, smoothstep(0.0, 0.72, length(q)));
  vec3 c = film(s.rgb/max(s.a, 1e-3)*uExposure);
  c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c));
  gl_FragColor = vec4(mix(back, c, clamp(s.a, 0.0, 1.0)), 1.0);
}`;

const DARK = new THREE.Color(0, 0, 0);
const KEY = new THREE.Color(1.0, 0.80, 0.56), ABOVE = new THREE.Color('#8f7f9c'), BELOW = new THREE.Color('#6a4a3a'), EDGE = new THREE.Color(0.42, 0.56, 0.80);

/**
 * Light for a portrait: warm from the upper left, cool along the far edge, the same in every land and at night. It borrows the lamps of the world and only
 * turns them, because another number of lights would mean new shaders. Returns a function that puts everything back.
 */
function studio(scene: THREE.Scene, who: THREE.Object3D, camera: THREE.Camera) {
  const undo: (() => void)[] = [], side = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(side, up, back);
  scene.traverse((o) => {
    const l = o as THREE.Light & { groundColor?: THREE.Color };
    if (!l.isLight) return;
    l.layers.enable(LAYER);
    const { intensity } = l, color = l.color.clone(), ground = l.groundColor?.clone();
    undo.push(() => { l.intensity = intensity; l.color.copy(color); if (ground) l.groundColor!.copy(ground); });
    if (o instanceof THREE.DirectionalLight) {
      const at = o.position.clone(), shade = o.shadow.intensity;
      o.position.copy(o.target.position).addScaledVector(side, -0.62).addScaledVector(up, 0.62).addScaledVector(back, 0.75);
      o.updateMatrixWorld(); o.target.updateMatrixWorld();
      o.shadow.intensity = 0; l.color.copy(KEY); l.intensity = 1.6;
      undo.push(() => { o.position.copy(at); o.updateMatrixWorld(); o.shadow.intensity = shade; });
    } else if (l.groundColor) { l.color.copy(ABOVE); l.groundColor.copy(BELOW); l.intensity = 1.5; }
    else if (!who.getObjectById(o.id)) l.intensity = 0; // their own lantern still shines on them
  });
  for (const [u, v] of [[U.uEmber, DARK], [U.uLantern, DARK], [U.uFlameCol, DARK], [U.uEdge, EDGE], [U.uEdgeBack, DARK], [U.uEdgeDir, side], [U.uWet, 0]] as [{ value: unknown }, unknown][]) {
    const { value } = u;
    u.value = v;
    undo.push(() => { u.value = value; });
  }
  return () => undo.reverse().forEach((f) => f());
}

/**
 * A living picture of someone in the world, painted from their own model where they stand, so it moves, blinks .
 * It is drawn in a corner of the game's canvas just before the game itself covers it, and copied from there.
 */
export class Portrait {
  readonly view = document.createElement('canvas');
  private ink = this.view.getContext('2d')!;
  private camera = new THREE.PerspectiveCamera(22, 1, 0.1, 30);
  private target?: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: COPY, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tSrc: { value: null }, uExposure: { value: 1 }, uLow: { value: new THREE.Color('#24151c') }, uHigh: { value: new THREE.Color('#8a5a40') } },
  }));
  private flat = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sitter: Sitter | null = null;
  private drawn = -1e9;
  private look = new THREE.Vector3(); private port = new THREE.Vector4(); private clear = new THREE.Color();

  constructor() {
    this.camera.layers.set(LAYER);
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  /** Who sits, or null to put the brushes away. */
  sit(who: Sitter | null) {
    this.sitter?.root.traverse((o) => { if (!(o as THREE.Light).isLight) o.layers.disable(LAYER); }); // or they stand behind whoever comes next
    this.sitter = who; this.drawn = -1e9; if (!who) { this.target?.dispose(); this.target = undefined; }
  }

  /** Call right before the game is drawn. `size`: width of the picture on screen in CSS pixels. */
  draw(r: THREE.WebGLRenderer, scene: THREE.Scene, size: number) {
    const { sitter: who, camera, look } = this, now = performance.now();
    if (!who || now - this.drawn < EVERY) return;
    this.drawn = now;
    const n = Math.min(Math.round(size * Math.min(2, devicePixelRatio)), 512, r.domElement.width, r.domElement.height);
    if (n < 8) return;
    if (this.target?.width !== n) {
      this.target?.dispose();
      this.target = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: 4 });
      this.view.width = this.view.height = n;
    }
    who.root.traverse((o) => o.layers.enable(LAYER)); // the model may have arrived or changed since

    const { height, portrait } = who.def, { likeness: face } = who, show = face ? face.size * (portrait?.show ?? HEADS) : height * (portrait?.show ?? 0.62), a = who.root.rotation.y + (portrait?.turn ?? 0.35), far = show / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (face) look.copy(face.at).setY(face.at.y - face.size * (portrait?.up ?? 0.20));
    else { look.copy(who.pos); look.y += height * (portrait?.up ?? 0.74) - (who.sunk ?? 0); }
    camera.position.set(look.x + Math.sin(a) * far, look.y + far * 0.10, look.z + Math.cos(a) * far);
    camera.lookAt(look);

    const { background, matrixWorldAutoUpdate } = scene, shade = r.shadowMap.render, clear = r.autoClear, alpha = r.getClearAlpha();
    r.getClearColor(this.clear); r.getViewport(this.port);
    const restore = studio(scene, who.root, camera);
    try {
      scene.background = null; scene.matrixWorldAutoUpdate = false; // everything else stands as it was a frame ago
      r.shadowMap.render = () => {};
      who.root.updateMatrixWorld(true);
      r.autoClear = true;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.target);
      r.render(scene, camera);
      const { uniforms } = this.quad.material, k = r.getPixelRatio();
      uniforms.tSrc.value = this.target.texture; uniforms.uExposure.value = EXPOSURE;
      r.setRenderTarget(null);
      r.setViewport(0, 0, n / k, n / k);
      r.render(this.flat, this.ortho);
      this.ink.drawImage(r.domElement, 0, r.domElement.height - n, n, n, 0, 0, n, n);
    } finally {
      restore();
      scene.background = background; scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
      r.shadowMap.render = shade; r.autoClear = clear;
      r.setClearColor(this.clear, alpha); r.setViewport(this.port);
    }
  }
}
