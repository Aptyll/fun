import * as THREE from 'three';
import { iconUrl, loadBlades, lying } from '../items/art';
import { patch } from '../render/material';
import { loadGear, type Assets, type Kit } from '../world/assets';
import type { Rarity } from '../world/combatfx';
import { slotOf, type Item, type Kind, type Slot } from './items';

// How gear looks: on the ground, on the hero and as a picture. Everything that turns an item into something visible is here.

type Tint = [number, number, number];
const hex = (h: string): Tint => new THREE.Color(h).toArray() as Tint;
/** Cloth colours by rarity. The hood is never dyed: deep crimson is who the hero is. No blue or pink, which belong to the teleporter and to enemies. */
const DYE: Record<Rarity, Tint> = { common: hex('#8a5a34'), magic: hex('#3f7a52'), rare: hex('#7d4aa6'), legendary: hex('#f0dcae') };
/** Multiplies the pale plates. */
const PLATE: Record<Rarity, Tint> = { common: [0.62, 0.58, 0.56], magic: [0.95, 0.62, 0.40], rare: [0.52, 0.50, 0.82], legendary: [1.25, 0.86, 0.34] };

const DYE_GLSL = /* glsl */ `{ vec3 d = diffuseColor.rgb; float hi = max(d.r, max(d.g, d.b)), k = smoothstep(0.55, 0.78, (d.r-max(d.g,d.b))/max(hi, 1e-3));
  diffuseColor.rgb = mix(d, uDye.rgb*(d.r*1.9+0.04), k*uDye.a); }`;
const PLATE_GLSL = /* glsl */ `{ vec3 d = diffuseColor.rgb; float hi = max(d.r, max(d.g, d.b)), lo = min(d.r, min(d.g, d.b)), k = (1.0-smoothstep(0.50, 0.66, (hi-lo)/max(hi, 1e-3)))*smoothstep(0.07, 0.20, hi);
  diffuseColor.rgb = mix(d, d*uPlate.rgb, k*uPlate.a); }`;

interface Paint { uDye: { value: THREE.Vector4 }; uPlate: { value: THREE.Vector4 } }
const paint = (): Paint => ({ uDye: { value: new THREE.Vector4(1, 1, 1, 0) }, uPlate: { value: new THREE.Vector4(1, 1, 1, 0) } });
function set(p: Paint, slot: Slot, rarity?: Rarity) {
  if (slot === 'cloak') p.uDye.value.set(...(rarity ? DYE[rarity] : [0, 0, 0] as Tint), rarity ? 1 : 0);
  if (slot === 'mail') p.uPlate.value.set(...(rarity ? PLATE[rarity] : [1, 1, 1] as Tint), rarity ? 1 : 0);
}

/** A copy of a material that can be dyed on its own. `opts` are the options the original was patched with. */
function dyeable(mat: THREE.MeshStandardMaterial, p: Paint, what: 'dye' | 'plate', opts: object) {
  const m = mat.clone();
  patch(m, { ...opts, fragHead: 'uniform vec4 uDye, uPlate;', color: what === 'dye' ? DYE_GLSL : PLATE_GLSL });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { base.call(m, sh, r); Object.assign(sh.uniforms, p); };
  return m;
}

/** What the hero needs to change clothes. */
export interface Outfit { blade(geo: THREE.BufferGeometry, mat: THREE.Material): void; cloth: THREE.Mesh[]; plates: THREE.Mesh[] }

export class Look {
  private wornPaint = paint();
  private pictures = new Map<string, string>();
  private studio?: { scene: THREE.Scene; camera: THREE.OrthographicCamera; target: THREE.WebGLRenderTarget };
  private groundMats = new Map<string, THREE.Material>();

  /** Finished looks by kind and rarity (src/items/art.ts), and one plain shape per kind for everything else. They arrive after play has begun. */
  private blades?: Kit; private kit?: Kit;
  private arrival?: Promise<void>;

  constructor(private A: Assets, private renderer: THREE.WebGLRenderer, private outfit: Outfit) {
    const opts = { abyss: true, hero: true }, cloth = dyeable(A.hero.mat, this.wornPaint, 'dye', opts), plate = dyeable(A.hero.mat, this.wornPaint, 'plate', opts);
    outfit.cloth.forEach((m) => { m.material = cloth; });
    outfit.plates.forEach((m) => { m.material = plate; });
  }

  /** Downloads the models, once. Until it is done the hero keeps the ember sword and drops show only their light. */
  ready(): Promise<void> {
    this.arrival ??= Promise.all([loadGear(), loadBlades()]).then(([kit, blades]) => { this.kit = kit; this.blades = blades; });
    this.arrival.catch(() => { this.arrival = undefined; }); // tried again the next time something needs it
    return this.arrival;
  }

  private model({ kind, rarity }: { kind: Kind; rarity?: Rarity }): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } {
    const made = this.blades?.geo[`${kind}-${rarity}`];
    if (made) return { geo: made, mat: this.blades!.mat };
    const plain = this.kit?.geo[kind];
    return plain ? { geo: plain, mat: this.kit!.mat } : { geo: this.A.hero.geo.sword, mat: this.A.hero.mat };
  }

  /** Shows what the hero wears. */
  wear(worn: Partial<Record<Slot, Item>>) {
    const { geo, mat } = this.model(worn.blade ?? { kind: 'greatsword' });
    this.outfit.blade(geo, mat);
    set(this.wornPaint, 'cloak', worn.cloak?.rarity);
    set(this.wornPaint, 'mail', worn.mail?.rarity);
  }

  /** A model to lie on the ground, about life size. */
  lying(item: Item): THREE.Object3D {
    if (this.kit) return this.pose(item);
    const g = new THREE.Group();
    this.ready().then(() => g.add(this.pose(item)), () => {});
    return g;
  }

  private pose(item: Item): THREE.Object3D {
    const finished = lying(`${item.kind}-${item.rarity}`);
    if (finished) return finished;
    const { geo, mat } = this.model(item), slot = slotOf(item), g = new THREE.Group();
    let m: THREE.Material = mat;
    if (slot === 'cloak' || slot === 'mail') {
      const key = `${slot}-${item.rarity}`;
      if (!this.groundMats.has(key)) { const p = paint(); set(p, slot, item.rarity); this.groundMats.set(key, dyeable(mat, p, slot === 'cloak' ? 'dye' : 'plate', { hero: true })); }
      m = this.groundMats.get(key)!;
    }
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    if (slot === 'blade') { mesh.rotation.set(-Math.PI / 2 + 0.05, 0, 0); mesh.position.set(0, 0.07, 0.6); mesh.scale.setScalar(1.0); } // flat, its middle on the spot
    else if (slot === 'keepsake') { mesh.scale.setScalar(1.25); mesh.position.y = 0.38; mesh.rotation.x = -0.3; }
    else { mesh.scale.setScalar(0.85); mesh.position.y = slot === 'cloak' ? 0.40 : 0.32; mesh.rotation.x = -0.42; }
    g.add(mesh);
    return g;
  }

  /** The small lamp that keeps the hero company. */
  companion() {
    const o = new THREE.Group();
    o.scale.setScalar(0.62);
    this.ready().then(() => { const m = new THREE.Mesh(this.kit!.geo.lantern, this.kit!.mat); m.castShadow = true; o.add(m); }, () => {});
    return o;
  }

  /** Address of a square picture of the item, or '' while its model is still on the way. Drawn from the model the first time it is asked for. */
  picture(item: Item): string {
    const key = `${item.kind}-${item.rarity}`;
    let url = this.pictures.get(key) ?? iconUrl(key);
    if (!url && this.kit) this.pictures.set(key, (url = this.draw(item)));
    return url ?? '';
  }

  private draw(item: Item) {
    const SIZE = 168, { renderer } = this;
    if (!this.studio) {
      const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), key = new THREE.DirectionalLight(0xffe2c0, 3.4), rim = new THREE.DirectionalLight(0xb9a6ff, 2.2);
      key.position.set(-2, 4, 5); rim.position.set(4, 2, -3); camera.position.z = 8;
      // plain gradient surroundings, so metal reads as metal in every map
      const sky = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying vec3 p; void main(){ gl_FragColor = vec4(mix(vec3(.16,.10,.12), vec3(1.0,.92,.88), smoothstep(-.3,.9,p.y+p.z*.35)), 1.); }' }));
      sky.add(ball);
      const g = new THREE.PMREMGenerator(renderer);
      scene.environment = g.fromScene(sky).texture;
      g.dispose(); ball.geometry.dispose(); ball.material.dispose();
      scene.add(key, rim, new THREE.HemisphereLight(0xfff0e4, 0x584050, 1.1));
      this.studio = { scene, camera, target: new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, type: THREE.HalfFloatType }) };
    }
    const { scene, camera, target } = this.studio, { geo, mat } = this.model(item), slot = slotOf(item), p = paint();
    set(p, slot, item.rarity);
    const flat = new THREE.MeshStandardMaterial({ map: mat.map, normalMap: mat.normalMap, roughnessMap: mat.roughnessMap, metalnessMap: mat.metalnessMap, metalness: 1, roughness: 1, emissiveMap: mat.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.1 });
    flat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, p);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uDye, uPlate;').replace('#include <color_fragment>', `#include <color_fragment>\n${DYE_GLSL}${PLATE_GLSL}`);
    };
    flat.customProgramCacheKey = () => 'gear-picture';
    const mesh = new THREE.Mesh(geo, flat), hold = new THREE.Group();
    hold.add(mesh);
    if (slot === 'blade') hold.rotation.z = -Math.PI / 4;
    else hold.rotation.set(0.16, slot === 'mail' ? -0.3 : 0.25, 0);
    hold.updateMatrixWorld(true);
    // frame it by its real outline
    const box = new THREE.Box3().setFromObject(hold, true), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), half = Math.max(size.x, size.y) / 2 / 0.92;
    hold.position.set(-mid.x, -mid.y, 0);
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
    camera.updateProjectionMatrix();
    scene.add(hold);
    const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, px = new Uint16Array(SIZE * SIZE * 4);
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0); renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    renderer.setRenderTarget(was);
    renderer.setClearAlpha(alpha); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    scene.remove(hold);
    flat.dispose();
    const c = document.createElement('canvas'), g = c.getContext('2d')!, img = new ImageData(SIZE, SIZE), half2 = THREE.DataUtils.fromHalfFloat;
    c.width = c.height = SIZE;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4, a = Math.min(1, half2(px[from + 3]));
      for (let k = 0; k < 3; k++) {
        const v = a > 0 ? half2(px[from + k]) / a : 0, soft = 1 - Math.exp(-v * 1.35); // gentle shoulder, like the game's own grade
        img.data[to + k] = 255 * (soft <= 0.0031308 ? soft * 12.92 : 1.055 * soft ** (1 / 2.4) - 0.055);
      }
      img.data[to + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

}
