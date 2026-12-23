/**
 * Published models carry small copies of their textures so that play can start early. This fetches the full ones and swaps them in while the
 * hero is already walking, a few at a time, whatever covers most of the screen first. Runs of `npm run dev` load full textures straight away.
 */
import { CLASS } from '../classes/classes';
import * as THREE from 'three';

interface Job { texture: THREE.Texture; url: string; rank: number; small: unknown; tries: number }

const KITS = [CLASS.model, 'paving', 'stone', 'trees', 'cliffs', 'machines'], LAST = ['canyon'];
const AT_ONCE = 2, PAUSE = 90; // the pause spreads uploads out, so no single frame has to take two
const queue: Job[] = [], done = new Set<Job>();
let going = false, busy = 0, idle: (() => void)[] = [];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Remembers that a texture has a full version at `url`. `slot` is what it does: colour first, then bumps, then shine. */
export function later(kit: string, slot: 'map' | 'normalMap' | 'other', texture: THREE.Texture, url: string) {
  const near = KITS.indexOf(kit), order = near >= 0 ? near : LAST.includes(kit) ? 20 : 10;
  queue.push({ texture, url, rank: { map: 0, normalMap: 100, other: 200 }[slot] + order, small: texture.image, tries: 0 });
  if (going) run();
}

/** Starts fetching full textures. Resolves when none are left, or none that can be reached. */
export function refine(): Promise<void> {
  going = true;
  return new Promise((r) => { idle.push(r); run(); });
}

function run() {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) queue.length = 0; // the player asked to use little data
  queue.sort((a, b) => a.rank - b.rank);
  while (busy < AT_ONCE && queue.length) {
    busy++;
    const job = queue.shift()!;
    void sharpen(job).catch(async (e) => {
      if (++job.tries < 3) { await wait(3000 * job.tries); queue.push(job); } else console.warn('Kept a small texture', job.url, e); // softer, but the game goes on
    }).then(() => { busy--; run(); });
  }
  if (!busy && !queue.length) { idle.forEach((f) => f()); idle = []; }
}

async function sharpen(job: Job) {
  const reply = await fetch(job.url, { priority: 'low' });
  if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
  const image = await createImageBitmap(await reply.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); // decodes off the main thread
  show(job.texture, image);
  job.texture.onUpdate = () => { image.close(); job.texture.onUpdate = null; }; // on the graphics card now, so free the 16 MB copy
  done.add(job);
  await wait(PAUSE);
}

function show(t: THREE.Texture, image: unknown) {
  t.dispose(); // a texture cannot change size in place
  t.image = image;
  t.needsUpdate = true;
}

/** After the browser takes the graphics card away, textures are sent again: go back to the small copies, which are still in memory, and refetch. */
export function survive(canvas: HTMLCanvasElement) {
  canvas.addEventListener('webglcontextlost', () => {
    for (const job of done) { job.texture.onUpdate = null; show(job.texture, job.small); queue.push(job); }
    done.clear();
  });
  canvas.addEventListener('webglcontextrestored', () => { if (going) run(); });
}
