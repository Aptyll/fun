// Works out lighter versions of scenery models: the same vertices joined into fewer triangles, for when the camera is too far away
// to tell. Runs by itself, for `npm run dev` and inside `npm run build`, so models need nothing extra from Blender.
// src/world/herd.ts picks the version to draw. Each version is stored as `extras.lighter` on its mesh: which accessor, and its error in metres.
import { MeshoptEncoder as M } from 'meshoptimizer/encoder';
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';

/** Largest distance, in metres, each version may stray from the original. */
const STRAY = [0.008, 0.02];
/** A version has to save this share of the one before it to be worth its download. */
const WORTH = 0.15;
/** What moves is drawn one at a time and seen up close, so it stays whole. */
const WHOLE = /^(enemies\/|folk\/(lights|things)$|wayfinder$|sage$|weapons|wear|gatewarden|hearth)/;
/** What moves and throws a shadow, which is drawn anew in every frame. It gets a stand-in for its shadow alone: see src/render/shade.ts.
 * The hero is not here, because the body below serves for his shadow too. */
const SHADED = /^(enemies\/|folk\/|wayfinder$|sage$|gatewarden|heron|bellwether|harbourmaster|snuffer)/;
/** How far a stand-in may stray, in metres: less than one dot of the sun map at its sharpest, which is 1.3 cm wide and blurred over two. */
const SHADE = 0.01;
/** Bodies the adventurers of src/adventurers/ share with the hero. There can be several of them, always further from the camera's middle than the hero, so they get
 * one version of about a third. Folds and seams come from the normal map there, so turned normals count for less than on stone. */
const BODY = /^hero(\.|$)/, BODY_STRAY = [0.01];
/** The people of the villages: drawn whole in talks and scenes, and from this while somebody walks about among them, a dozen at a time. */
const PEOPLE = /^folk\/(?!lights$|things$)/, PEOPLE_STRAY = [0.005];

interface Doc {
  accessors: { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; sparse?: unknown }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number; target?: number }[]; buffers: { byteLength: number }[];
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number; targets?: unknown }[]; extras?: object }[];
}
export interface LighterRef { index: number; off: number }

/** Adds lighter versions to a plain .glb. Files that are not still scenery come back as they were. */
export async function withLighter(name: string, file: Buffer): Promise<Buffer> {
  const whole = WHOLE.test(name), shaded = SHADED.test(name);
  if (whole && !shaded) return file;
  const people = PEOPLE.test(name), body = people || BODY.test(name);
  await Promise.all([S.ready, M.ready]);
  const length = file.readUInt32LE(12), j = JSON.parse(file.toString('utf8', 20, 20 + length)) as Doc, bin = file.subarray(28 + length, 28 + length + file.readUInt32LE(20 + length));
  const chunks: Uint8Array[] = [bin, Buffer.alloc(-bin.length & 3)];
  let end = bin.length + (-bin.length & 3);
  const floats = (i: number, n: number) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView!], step = v.byteStride ?? n * 4, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float32Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin.readFloatLE(from + k * step + c * 4);
    return out;
  };
  for (const mesh of j.meshes ?? []) {
    const [p] = mesh.primitives, { POSITION, NORMAL, TEXCOORD_0: UV } = p.attributes;
    if (mesh.primitives.length > 1 || p.indices === undefined || p.targets || (p.mode ?? 4) !== 4 || NORMAL === undefined || UV === undefined) continue;
    if ([POSITION, NORMAL, UV, p.indices].some((i) => j.accessors[i].sparse || j.accessors[i].bufferView === undefined) || [POSITION, NORMAL, UV].some((i) => j.accessors[i].componentType !== 5126)) continue;
    const ia = j.accessors[p.indices], iv = j.bufferViews[ia.bufferView!], at = (iv.byteOffset ?? 0) + (ia.byteOffset ?? 0), wide = ia.componentType === 5125;
    const index = Uint32Array.from({ length: ia.count }, (_, i) => (wide ? bin.readUInt32LE(at + i * 4) : bin.readUInt16LE(at + i * 2)));
    const pos = floats(POSITION, 3), nor = floats(NORMAL, 3), uv = floats(UV, 2), n = pos.length / 3, look = new Float32Array(n * 5), scale = S.getScale(pos, 3);
    for (let i = 0; i < n; i++) { look.set(nor.subarray(i * 3, i * 3 + 3), i * 5); look.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
    const lighter: LighterRef[] = [];
    const keep = (out: Uint32Array, error: number): LighterRef => {
      const order = Uint32Array.from(out), [map] = M.reorderMesh(order, true, true), back = new Uint32Array(n);
      map.forEach((to, from) => { if (to !== 0xffffffff) back[to] = from; });
      const bytes = wide ? new Uint8Array(order.map((v) => back[v]).buffer) : new Uint8Array(Uint16Array.from(order, (v) => back[v]).buffer), pad = -bytes.length & 3;
      j.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: bytes.length, target: 34963 });
      chunks.push(bytes, Buffer.alloc(pad));
      end += bytes.length + pad;
      return { index: j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: ia.componentType, count: order.length, type: 'SCALAR' }) - 1, off: Math.max(0.001, Number((error * scale).toFixed(4))) };
    };
    let last = index.length;
    if (!whole) for (const stray of people ? PEOPLE_STRAY : body ? BODY_STRAY : STRAY) {
      // both weights are a share of the model's size. A normal turned by 1 counts like a surface moved by 30 cm, and a texture slid across its
      // whole width like 1 m. With less on the normals, bevels vanish and stone and metal catch the light differently.
      const turn = (body ? 0.05 : 0.3) / scale, slide = (body ? 0.6 : 1) / scale, [out, error] = S.simplifyWithAttributes(index, pos, 3, look, 5, [turn, turn, turn, slide, slide], null, 0, stray / scale);
      if (!out.length || out.length > last * (1 - WORTH)) continue;
      last = out.length;
      lighter.push(keep(out, error));
    }
    if (lighter.length) mesh.extras = { ...mesh.extras, lighter };
    // a shadow has no bevels and no texture, so only the shape counts
    const [least, error] = shaded ? S.simplify(index, pos, 3, 0, SHADE / scale, ['Permissive']) : [index, 0];
    if (least.length && least.length < index.length * (1 - WORTH)) mesh.extras = { ...mesh.extras, shade: keep(least, error) };
  }
  j.buffers[0].byteLength = end;
  let text = Buffer.from(JSON.stringify(j));
  text = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + end, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  mid.writeUInt32LE(end, 0); mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, text, mid, ...chunks]);
}
