// Shrinks models for the web. Runs by itself inside `npm run build` (see vite.config.ts): commit plain .glb files from Blender and nothing else.
//   shapes    meshopt compression, about a quarter of the size. The game unpacks them to the same plain float attributes.
//   detail    lighter versions of still scenery are added, for when it is far away (see tools/lod.ts).
//   textures  each large one is split in two: a small copy inside the model, enough to start playing, and the untouched original
//             beside it, which src/world/refine.ts swaps in during play.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { MeshoptEncoder as M } from 'meshoptimizer/encoder';
import sharp from 'sharp';
import type { Plugin } from 'vite';
import { type LighterRef, withLighter } from './lod.ts';

/** Width of the small copies. Colour carries the look, so it keeps more. */
const SMALL = { color: 1024, other: 512 };
/** Smaller still for what the opening alone shows and for small things met later on the first map: they come with the first download, and the large copies follow while the title is up. */
const FIRST = /^(hearth|refuge|traces)$/, SMALLER = { color: 768, other: 256 };
// the small copies are AVIF: a third smaller than WebP, and closer to the original in bumps and shine, where WebP halves the colour detail
const WORTH = 50_000; // splitting a texture costs a request, so it has to save at least this many bytes up front

const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 } as Record<string, number>;
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const;
const UNUSED = 0xffffffff, FLOAT = 5126, MESHOPT = 'KHR_meshopt_compression';

interface Accessor { bufferView: number; byteOffset?: number; componentType: keyof typeof TYPES; count: number; type: string; normalized?: boolean; sparse?: unknown }
interface View { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number; target?: number; extensions?: Record<string, unknown> }
interface Primitive { attributes: Record<string, number>; indices?: number; mode?: number; targets?: unknown }
interface Material { pbrMetallicRoughness?: { baseColorTexture?: { index: number } }; emissiveTexture?: { index: number } }
interface Image { name?: string; mimeType?: string; bufferView?: number; extras?: object }
interface Gltf {
  accessors: Accessor[]; bufferViews: View[]; buffers: { byteLength: number; extensions?: object }[]; meshes?: { primitives: Primitive[]; extras?: { lighter?: LighterRef[]; shade?: LighterRef } }[];
  images?: Image[]; materials?: Material[]; textures?: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[];
  extensionsUsed?: string[]; extensionsRequired?: string[];
}
/** Packed file contents by path below public/models. */
export type Packed = Map<string, Uint8Array>;

const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 10);

export async function packModel(name: string, plain: Buffer): Promise<Packed> {
  const file = await withLighter(name, plain);
  await M.ready;
  const length = file.readUInt32LE(12), j = JSON.parse(file.toString('utf8', 20, 20 + length)) as Gltf, bin = file.subarray(28 + length), out: Packed = new Map();
  if (j.accessors.some((a) => a.sparse || a.bufferView === undefined)) throw new Error(`${name}.glb: sparse accessors are not supported by tools/pack.ts`);

  // --- read every accessor into tightly packed arrays
  const data = j.accessors.map((a) => {
    const v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], size = PARTS[a.type] * T.BYTES_PER_ELEMENT, step = v.byteStride ?? size;
    const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), tight = new Uint8Array(a.count * size);
    for (let i = 0; i < a.count; i++) tight.set(bin.subarray(from + i * step, from + i * step + size), i * size);
    return new T(tight.buffer);
  });

  // --- order triangles and vertices so neighbours in the file are neighbours on the model, which is what makes them compress
  const uses = new Map<number, number>(), kind = new Map<number, string>();
  const prims = (j.meshes ?? []).flatMap((m) => m.primitives);
  for (const p of prims) for (const [k, i] of [...Object.entries(p.attributes), ...(p.indices === undefined ? [] : [['INDEX', p.indices] as const])]) {
    uses.set(i, (uses.get(i) ?? 0) + 1);
    kind.set(i, k);
  }
  const lighter = new Map((j.meshes ?? []).map((m) => [m.primitives[0], [...(m.extras?.lighter ?? []), ...(m.extras?.shade ? [m.extras.shade] : [])]]));
  for (const l of [...lighter.values()].flat()) kind.set(l.index, 'INDEX');
  for (const p of prims) {
    if (p.indices === undefined || p.targets || (p.mode ?? 4) !== 4 || [p.indices, ...Object.values(p.attributes)].some((i) => uses.get(i)! > 1)) continue;
    const index = Uint32Array.from(data[p.indices]), [remap, count] = M.reorderMesh(index, true, true);
    data[p.indices] = j.accessors[p.indices].componentType === 5125 ? index : Uint16Array.from(index);
    for (const l of lighter.get(p) ?? []) data[l.index] = data[l.index].map((v) => remap[v]) as typeof data[number];
    for (const i of Object.values(p.attributes)) {
      const from = data[i], n = PARTS[j.accessors[i].type], to = new (from.constructor as typeof Float32Array)(count * n);
      for (let v = 0; v < remap.length; v++) if (remap[v] !== UNUSED) for (let c = 0; c < n; c++) to[remap[v] * n + c] = from[v * n + c];
      data[i] = to;
      j.accessors[i].count = count;
    }
  }

  const views: View[] = [], chunks: Uint8Array[] = [];
  let end = 0, unpacked = 0;
  const append = (b: Uint8Array) => {
    const at = end, pad = -b.length & 3;
    chunks.push(b, new Uint8Array(pad));
    end += b.length + pad;
    return at;
  };

  // --- compress each accessor on its own
  j.accessors.forEach((a, i) => {
    const d = data[i], n = PARTS[a.type], k = kind.get(i) ?? '', target = j.bufferViews[a.bufferView].target;
    let bytes = new Uint8Array(d.buffer), stride = n * d.BYTES_PER_ELEMENT, filter: string | undefined, mode = 'ATTRIBUTES';
    if (k === 'INDEX' && a.count % 3 === 0 && stride > 1 && prims.every((p) => p.indices !== i || (p.mode ?? 4) === 4)) mode = 'TRIANGLES';
    else if (k === 'NORMAL' && a.componentType === FLOAT) { // 10 bits a side on an octahedron: within a fifth of a degree
      const four = new Float32Array(a.count * 4);
      for (let v = 0; v < a.count; v++) four.set((d as Float32Array).subarray(v * 3, v * 3 + 3), v * 4);
      bytes = M.encodeFilterOct(four, a.count, (stride = 8), 10) as Uint8Array<ArrayBuffer>;
      filter = 'OCTAHEDRAL';
      a.componentType = 5122;
      a.normalized = true;
    } else if (a.componentType === FLOAT && k) { // positions to 1/32768 of the model's size, texture coordinates to a sixteenth of a pixel
      const own = k.startsWith('_') || k.startsWith('WEIGHTS');
      bytes = M.encodeFilterExp(d as Float32Array, a.count, stride, own ? 12 : 15, own ? 'Separate' : 'SharedComponent') as Uint8Array<ArrayBuffer>;
      filter = 'EXPONENTIAL';
    }
    a.bufferView = views.length;
    delete a.byteOffset;
    if (mode === 'ATTRIBUTES' && stride % 4) { views.push({ buffer: 0, byteOffset: append(bytes), byteLength: bytes.length, target }); return; }
    const packed = mode === 'TRIANGLES' ? M.encodeGltfBuffer(bytes, a.count, stride, mode) : M.encodeGltfBuffer(bytes, a.count, stride, mode, 1);
    views.push({
      buffer: 1, byteOffset: unpacked, byteLength: a.count * stride, byteStride: mode === 'ATTRIBUTES' && k ? stride : undefined, target,
      extensions: { [MESHOPT]: { buffer: 0, byteOffset: append(packed), byteLength: packed.length, byteStride: stride, count: a.count, mode, filter } },
    });
    unpacked += a.count * stride + (-(a.count * stride) & 3);
  });

  // --- textures
  const source = (t?: { index: number }) => { const x = t && j.textures?.[t.index]; return x?.extensions?.EXT_texture_webp?.source ?? x?.source; };
  const colours = new Set((j.materials ?? []).flatMap((m) => [source(m.pbrMetallicRoughness?.baseColorTexture), source(m.emissiveTexture)]));
  await Promise.all((j.images ?? []).map(async (im, i) => {
    if (im.bufferView === undefined) return undefined;
    const v = j.bufferViews[im.bufferView], full = Uint8Array.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const { width = 0 } = await sharp(full).metadata(), size = FIRST.test(name) ? SMALLER : SMALL, to = colours.has(i) ? size.color : size.other;
    const small = width > to && im.mimeType === 'image/webp' ? await sharp(full).resize(to).avif({ quality: colours.has(i) ? 68 : 60, effort: 2, chromaSubsampling: '4:4:4' }).toBuffer() : full;
    return { full, small };
  })).then((list) => list.forEach((t, i) => {
    if (!t) return;
    const im = j.images![i], split = t.full.length - t.small.length > WORTH;
    if (split) {
      const path = `${name}.${i}.webp`;
      out.set(path, t.full);
      im.extras = { ...im.extras, full: `${basename(path)}?v=${hash(t.full)}` };
      im.mimeType = 'image/avif';
    }
    const b = split ? t.small : t.full;
    im.bufferView = views.push({ buffer: 0, byteOffset: append(b), byteLength: b.length }) - 1;
  }));

  j.bufferViews = views;
  j.buffers = [{ byteLength: end }, { byteLength: unpacked, extensions: { [MESHOPT]: { fallback: true } } }];
  for (const k of ['extensionsUsed', 'extensionsRequired'] as const) j[k] = [...new Set([...(j[k] ?? []), MESHOPT, 'KHR_mesh_quantization'])];

  let text = Buffer.from(JSON.stringify(j));
  text = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]);
  const head = (n: number, tag: number) => { const h = Buffer.alloc(8); h.writeUInt32LE(n, 0); h.writeUInt32LE(tag, 4); return h; };
  const body = Buffer.concat([head(text.length, 0x4e4f534a), text, head(end, 0x004e4942), ...chunks]), start = Buffer.alloc(12);
  start.write('glTF'); start.writeUInt32LE(2, 4); start.writeUInt32LE(12 + body.length, 8);
  out.set(`${name}.glb`, Buffer.concat([start, body]));
  return out;
}

/** Packs public/models into dist/models during a build, and tells the game the size and version of every model and texture. */
export function packModels(): Plugin {
  const at = (dir: string) => readdirSync(join('public', dir), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice('public/'.length));
  const packed: Packed = new Map();
  let outDir = 'dist';
  return {
    name: 'pack-models',
    async config(_, { command }) {
      const files: Record<string, [bytes: number, version: string]> = {}, list = [...at('models'), ...at('textures')].map((f) => [f, readFileSync(join('public', f))] as const);
      let before = 0, after = 0, later = 0;
      await Promise.all(list.map(async ([f, raw]) => {
        let b: Uint8Array = raw;
        if (command === 'build' && f.endsWith('.glb')) {
          for (const [k, v] of await packModel(f.slice('models/'.length, -4), raw)) {
            packed.set(`models/${k}`, v);
            if (k.endsWith('.glb')) b = v; else later += v.length;
          }
          before += raw.length;
          after += b.length;
        }
        files[f] = [b.length, command === 'build' ? hash(b) : ''];
      }));
      const mb = (n: number) => `${(n / 1e6).toFixed(1)} MB`;
      if (command === 'build') console.log(`models: ${mb(before)} packed to ${mb(after)}, plus ${mb(later)} of full textures fetched during play`);
      return { define: { __FILES__: JSON.stringify(files) } };
    },
    /** While developing, models are served plain, with only their lighter versions and stand-ins for shadows added. */
    configureServer(server) {
      const made = new Map<string, { at: number; file: Promise<Buffer> }>();
      server.middlewares.use((req, res, next) => {
        const f = /^\/models\/(.+)\.glb(\?|$)/.exec(req.url ?? '')?.[1], path = f && join('public/models', `${f}.glb`);
        if (!f || !path || f.includes('..') || !existsSync(path)) { next(); return; }
        const at = statSync(path).mtimeMs, had = made.get(f), m = had?.at === at ? had : { at, file: withLighter(f, readFileSync(path)) };
        made.set(f, m);
        m.file.then((b) => { res.setHeader('Content-Type', 'model/gltf-binary'); res.setHeader('Content-Length', b.length); res.end(b); }, next);
      });
    },
    /** A second loader would work in `npm run dev` and then fail for every player, so stop it here. */
    resolveId: { order: 'pre', handler(id, from) {
      if (id.includes('GLTFLoader') && from && !from.includes('node_modules') && !from.endsWith('/src/world/model.ts')) this.error(`${from}: load models with openModel() from src/world/model.ts. Published models are packed, and only that can read them.`);
    } },
    configResolved(c) { outDir = c.build.outDir; },
    /** Vite has copied public/ by now, so the packed files replace the plain ones. */
    writeBundle() {
      for (const [f, b] of packed) {
        mkdirSync(dirname(join(outDir, f)), { recursive: true });
        writeFileSync(join(outDir, f), b);
      }
    },
  };
}
