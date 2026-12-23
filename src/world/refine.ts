/**
 * Looks after the textures of models. Published models carry small copies so that play can start early; this fetches the full ones and swaps them
 * in while the hero is already walking, whatever covers most of the screen first. On the way they are compressed to a quarter of the memory
 * (see squeeze.ts), if the card can. When the hero leaves a map, what the next one does not use goes back to its small copy and off the card.
 * Runs of `npm run dev` load full textures straight away, and only compress them.
 */
import { CLASS } from '../classes/classes';
import * as THREE from 'three';
import { decode, release } from './picture';
import { able, Press, type Use } from './squeeze';

type Slot = 'map' | 'normalMap' | 'emissiveMap' | 'other';
/** A texture's own bytes, and an <img> of them. */
export interface Picture { blob: Blob; spare: HTMLImageElement }
interface Job {
  kit: string; texture: THREE.Texture;
  /** Where the full version is, if the model holds a small copy. */
  url?: string;
  use: Use; rank: number; small: { image: HTMLImageElement; blob: Blob; format: THREE.AnyPixelFormat }; tries: number; state: 'small' | 'queued' | 'full';
}

const KITS = [CLASS.model, 'paving', 'stone', 'trees', 'cliffs', 'machines', 'hearth'], LAST = ['canyon'];
const RELIEF = 'paving'; // the one kit whose shine picture hides the height of the stone in its red channel, for paving.ts and sand.ts
const AT_ONCE = 2, PAUSE = 90; // the pause spreads uploads out, so no single frame has to take two
const TINY = 256; // no point in compressing less
const queue: Job[] = [], jobs = new Map<THREE.Texture, Job>();
let begun = false, going = false, busy = 0, idle: (() => void)[] = [], hurried = false;
let press: Press | null = null, turn: Promise<unknown> = Promise.resolve();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Takes charge of a model's texture. `slot` is what it does: colour first, then bumps, then shine and glow. */
export function later(kit: string, slot: Slot, texture: THREE.Texture, url?: string, pic?: Picture) {
  if (!pic || jobs.has(texture)) return;
  if (slot === 'normalMap') texture.format = THREE.RGFormat; // half the memory, and the same shader as the compressed one: z is worked out from the other two
  const near = KITS.indexOf(kit), order = near >= 0 ? near : LAST.includes(kit) ? 20 : 10;
  const job: Job = {
    kit, texture, url, rank: { map: 0, normalMap: 100, emissiveMap: 200, other: 200 }[slot] + order, tries: 0, state: 'small',
    use: slot === 'normalMap' ? 'bumps' : slot !== 'other' ? 'colour' : kit === RELIEF ? 'relief' : 'shine', small: { image: pic.spare, blob: pic.blob, format: texture.format },
  };
  texture.onUpdate = () => { texture.onUpdate = null; shed(job); };
  jobs.set(texture, job);
  want(job);
}

/** Frees the decoded copy, four times the size of the texture's file or more, and leaves the <img> in its place. */
function shed({ texture: t, small }: Job) {
  if (t.image instanceof ImageBitmap) t.image.close();
  t.image = small.image;
}

function want(job: Job) {
  if (job.state !== 'small') return;
  job.state = 'queued';
  if (!queue.includes(job)) queue.push(job);
  if (going) run();
}

/** Starts fetching full textures. Resolves when none are left, or none that can be reached. */
export function refine(): Promise<void> {
  begun = going = true;
  return new Promise((r) => { idle.push(r); run(); });
}

/** Works without pauses until `until` is over, for when the picture is covered anyway. */
export async function hurry(until: Promise<unknown>) {
  hurried = true;
  try { await until; } finally { hurried = false; }
}

function run() {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) for (const j of queue) j.url = undefined; // the player asked to use little data
  queue.sort((a, b) => a.rank - b.rank);
  while (busy < AT_ONCE && queue.length) {
    const job = queue.shift()!;
    if (job.state !== 'queued') continue; // let go in the meantime
    if (!job.url && !press) continue;
    busy++;
    void sharpen(job).catch(async (e) => {
      if (job.state !== 'queued') return;
      if (++job.tries < 3) { await wait(3000 * job.tries); if (job.state === 'queued') queue.push(job); } else console.warn('Kept a plain texture', job.url ?? job.kit, e); // softer, but the game goes on
    }).then(() => { busy--; run(); });
  }
  if (!busy && !queue.length) { press?.rest(); idle.forEach((f) => f()); idle = []; }
}

async function sharpen(job: Job) {
  const { texture: t, small, url, use } = job, from = small.image;
  if (!url && from.width * from.height < TINY * TINY) return;
  let source = small.blob;
  if (url) {
    const reply = await fetch(url, { priority: 'low' });
    if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
    source = await reply.blob();
  }
  const image = await decode(source); // decodes off the main thread
  const mine = turn.then(() => press?.squeeze(image, use, () => hurried)); // one at a time: they share the working memory
  turn = mine.catch(() => {});
  const s = await mine.catch((e) => { release(image); throw e; });
  if (press?.slow) { console.warn('This graphics card has no time to spare, so textures are no longer compressed'); press.rest(); press = null; }
  if (s || job.state !== 'queued') release(image);
  if (job.state !== 'queued') return;
  if (!s) {
    show(job, image, () => release(image)); // on the graphics card now, so free the 16 MB copy
    await wait(hurried ? 0 : PAUSE);
    return;
  }
  show(job, { width: s.width, height: s.height }, () => { t.mipmaps = []; }, s);
}

/** A texture cannot change size or format in place, so the old one is let go first. */
function show(job: Job, image: unknown, sent: () => void, packed?: { format: THREE.CompressedPixelFormat; mipmaps: THREE.CompressedTextureMipmap[] }) {
  const { texture: t } = job;
  if (job.state !== 'full') shed(job);
  t.dispose();
  t.image = image;
  t.format = packed?.format ?? job.small.format;
  t.mipmaps = packed?.mipmaps ?? [];
  t.generateMipmaps = !packed;
  (t as { isCompressedTexture?: boolean }).isCompressedTexture = !!packed;
  t.onUpdate = () => { sent(); t.onUpdate = null; };
  t.needsUpdate = true;
  job.state = 'full';
}

/** Back to the small copy, which is still in ordinary memory. It is sent to the card, and the full one fetched, only if it is drawn again. */
function soften(job: Job) {
  if (job.state === 'full') show(job, job.small.image, () => {}); else { shed(job); job.texture.dispose(); }
  job.state = 'small';
  job.texture.onUpdate = () => { job.texture.onUpdate = null; want(job); };
}

/** Takes every texture off the card that nothing under `roots` wears, except those of the kits in `keep`. */
export function letGo(roots: THREE.Object3D[], keep: (kit: string) => boolean) {
  const worn = new Set<unknown>();
  for (const root of roots) root.traverse((o) => { for (const m of [(o as THREE.Mesh).material].flat()) if (m) for (const v of Object.values(m)) if (v instanceof THREE.Texture) worn.add(v); });
  for (const job of jobs.values()) if (job.state !== 'small' && !worn.has(job.texture) && !keep(job.kit)) soften(job);
}

/** The hero is about to need this kit, or may be soon. */
export function ready(kit: string) { for (const job of jobs.values()) if (job.kit === kit) want(job); }

/** A model is gone for good. */
export function drop(texture: THREE.Texture | null) {
  const job = texture && jobs.get(texture);
  if (job) { job.state = 'small'; jobs.delete(texture); texture.onUpdate = null; }
}

/** Learns what the card can do. After the browser takes the card away, textures are sent again: go back to the small copies and refetch. */
export function survive(r: THREE.WebGLRenderer) {
  press = able(r) ? new Press(r) : null;
  r.domElement.addEventListener('webglcontextlost', () => { going = false; for (const job of jobs.values()) if (job.state === 'full') { soften(job); want(job); } });
  r.domElement.addEventListener('webglcontextrestored', () => { press &&= new Press(r); going = begun; if (going) run(); });
}
