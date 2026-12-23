import * as THREE from 'three';
import { loadLook } from '../items/art';
import type { RigData } from '../hero/rig';
import { kit, type Kit } from '../world/assets';
import { url } from '../world/files';
import type { Lighter } from '../world/herd';
import { CAPE } from './figure';

export const EMBERBLADE_MODEL = 'hero';
/** What every figure shares. `steel` is for the plain blade: a material must not serve skinned and unskinned meshes at once. */
export interface Parts { geo: THREE.BufferGeometry; sword: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; steel: THREE.MeshStandardMaterial; rig: RigData; /** Every blade by look, once it is there. Until then they carry the hero's plain one. */ blades: Kit | null }

/** Red cloth takes the wearer's colour with its folds and wear kept; pale plates take a tint. Gold trim, leather and the dark under the hood stay as painted. */
const DYE = `{
  float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), sat = (hi - lo)/max(hi, 1e-3);
  float red = smoothstep(0.55, 0.80, 1.0 - max(diffuseColor.g, diffuseColor.b)/max(diffuseColor.r, 1e-3)) * smoothstep(0.012, 0.05, diffuseColor.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCloth*(0.10 + diffuseColor.r*2.1), red);
  diffuseColor.rgb *= mix(vec3(1.0), uPlate, (1.0 - red)*(1.0 - smoothstep(0.25, 0.5, sat))*smoothstep(0.06, 0.2, hi));
}`;

let parts: Promise<Parts> | undefined;
export function loadParts(): Promise<Parts> {
  parts ??= (async () => {
    const dressed = { abyss: true, hero: true };
    const [k, plain, rig] = await Promise.all([
      kit(EMBERBLADE_MODEL, { ...dressed, color: DYE, fragHead: 'uniform vec3 uCloth, uPlate;' }, 4, true), kit(EMBERBLADE_MODEL, dressed, 4, true),
      fetch(url(`models/${EMBERBLADE_MODEL}.json`)).then((r) => r.json() as Promise<RigData>),
    ]);
    return { geo: together(k, rig), sword: k.geo.sword, mat: k.mat, steel: plain.mat, rig, blades: null };
  })();
  parts.catch(() => { parts = undefined; });
  return parts;
}

/** Fetches the blades. Called once somebody is about to be seen, because the first visit waits for nothing it does not need. */
export const arm = (p: Parts) => loadLook('greatsword').then((k) => { p.blades = k; });

const ease = (lo: number, hi: number, v: number) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** Body, plates and cloth as one mesh in its lighter version, with only the vertices that uses. */
function together({ geo }: Kit, rig: RigData) {
  const bone = (n: string) => rig.bones.findIndex((b) => b.name === n), cape = rig.bones.length, [chest, hips, left, right] = ['chest', 'hips', 'thighL', 'thighR'].map(bone);
  const P: number[] = [], N: number[] = [], T: number[] = [], J: number[] = [], W: number[] = [], I: number[] = [];
  for (const name of ['body', 'plates', 'cape', 'tailL', 'tailR', 'tabard']) {
    const g = geo[name], lighter = (g.userData.lighter as Lighter[] | undefined)?.[0]?.geo ?? g, index = lighter.index!, now = new Map<number, number>();
    const [p, n, uv, j, w, sheet] = ['position', 'normal', 'uv', '_joints', '_weights', '_cloth'].map((k) => g.getAttribute(k));
    for (let i = 0; i < index.count; i++) {
      const v = index.getX(i);
      let to = now.get(v);
      if (to === undefined) {
        now.set(v, (to = P.length / 3));
        P.push(p.getX(v), p.getY(v), p.getZ(v)); N.push(n.getX(v), n.getY(v), n.getZ(v)); T.push(uv.getX(v), uv.getY(v));
        if (j) { J.push(j.getX(v), j.getY(v), j.getZ(v), j.getW(v)); W.push(w.getX(v), w.getY(v), w.getZ(v), w.getW(v)); }
        else if (name === 'cape') {
          // sewn to the shoulders at the top, then handed from bone to bone on the way down
          const y = p.getY(v), sewn = ease(CAPE[0].y - 0.1, CAPE[0].y + 0.02, y), k1 = ease(CAPE[1].y + 0.14, CAPE[1].y - 0.14, y), k2 = ease(CAPE[2].y + 0.14, CAPE[2].y - 0.14, y);
          J.push(chest, cape, cape + 1, cape + 2);
          W.push(sewn, (1 - sewn) * (1 - k1), (1 - sewn) * k1 * (1 - k2), (1 - sewn) * k1 * k2);
        } else {
          // the skirts go along with the legs under them, more towards the hem
          const go = 0.8 * ease(0, 0.75, sheet.getY(v)), l = ease(-0.1, 0.1, p.getX(v));
          J.push(hips, left, right, 0);
          W.push(1 - go, go * l, go * (1 - l), 0);
        }
      }
      I.push(to);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  out.setIndex(I);
  return out;
}
