import { echo, type Grain, type Space, strike, WET } from './grains';
import { level } from './ring';
import type { Recorded, Texture, Woven } from './textures';
import rounds from './air/rounds.json';
import rain from './air/rain.mp3?url';
import stream from './air/stream.mp3?url';
import wind from './air/wind.mp3?url';
import { type Job, make } from './jobs';

type Data = Float32Array<ArrayBuffer>[];
let worker: Worker | null = null, barred = false, count = 0;
const pending = new Map<number, { done: (d: Data) => void; job: Job; sr: number }>();

/** Off the main thread, so the game never drops a frame for it. Pages that forbid workers do the sums themselves, one brief hitch at a time. */
function ask(job: Job, sr: number) {
  if (!worker && !barred) {
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { pending.get(data.id)?.done(data.out); pending.delete(data.id); };
      worker.onerror = () => { barred = true; worker = null; for (const p of pending.values()) p.done(make(p.job, p.sr)); pending.clear(); };
    } catch { barred = true; }
  }
  if (!worker) return Promise.resolve(make(job, sr));
  return new Promise<Data>((done) => { pending.set(++count, { done, job, sr }); worker!.postMessage({ id: count, job, sr }); });
}

async function buffer(ctx: BaseAudioContext, job: Job) {
  const data = await ask(job, ctx.sampleRate), b = ctx.createBuffer(data.length, data[0].length, ctx.sampleRate);
  data.forEach((d, i) => b.copyToChannel(d, i));
  return b;
}

/** Textures are kept, since maps share them. */
const kept = new Map<string, Promise<AudioBuffer>>();
function once(ctx: BaseAudioContext, job: Job) {
  const key = `${job.make} ${job.name} ${ctx.sampleRate}`;
  if (!kept.has(key)) kept.set(key, buffer(ctx, job));
  return kept.get(key)!;
}

const FILES: Record<Recorded, string> = { wind, rain, stream };
const WRAP = 0.3; // seconds the file runs on past its round at either end (WRAP in tools/sounds/air.py)

/** Exactly one round of a recording, which then loops without a seam. Silence if it can't be fetched: the game is fine without it. */
async function recording(ctx: BaseAudioContext, name: Recorded) {
  const n = Math.round(rounds[name] * ctx.sampleRate), out = ctx.createBuffer(1, n, ctx.sampleRate);
  try {
    const reply = await fetch(FILES[name]);
    if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
    const whole = await ctx.decodeAudioData(await reply.arrayBuffer()), from = Math.round(WRAP * ctx.sampleRate);
    out.copyToChannel(whole.getChannelData(0).subarray(from, from + n) as Float32Array<ArrayBuffer>, 0);
  } catch (e) {
    console.warn(`The sound of ${name} could not load`, e);
    kept.delete(`${name} ${ctx.sampleRate}`); // the next map tries again
  }
  return out;
}

export function texture(ctx: BaseAudioContext, name: Texture) {
  if (!(name in FILES)) return once(ctx, { make: 'texture', name: name as Woven });
  const key = `${name} ${ctx.sampleRate}`;
  if (!kept.has(key)) kept.set(key, recording(ctx, name as Recorded));
  return kept.get(key)!;
}

/** A new take of a single sound, heard in a place, with its loudest moment at 0.5. */
export async function grain(ctx: BaseAudioContext, name: Grain, space: Space) {
  if (!barred && !/grain|all/.test((window as unknown as { __off?: string }).__off ?? '')) return buffer(ctx, { make: 'grain', name, space });
  // without a worker the browser adds the echo, which holds the game up for less long
  const [dry, tail] = [[strike(name, ctx.sampleRate)], (tails[space] ??= echo(space, ctx.sampleRate))].map((sides) => {
    const b = ctx.createBuffer(sides.length, sides[0].length, ctx.sampleRate);
    sides.forEach((d, i) => b.copyToChannel(d as Float32Array<ArrayBuffer>, i));
    return b;
  });
  const off = new OfflineAudioContext(2, dry.length + tail.length, ctx.sampleRate), src = off.createBufferSource(), room = off.createConvolver(), wet = off.createGain();
  src.buffer = dry; room.normalize = false; room.buffer = tail; wet.gain.value = WET[name];
  src.connect(off.destination); src.connect(room).connect(wet).connect(off.destination);
  src.start();
  const out = await off.startRendering();
  level([out.getChannelData(0), out.getChannelData(1)]);
  return out;
}
const tails: Partial<Record<Space, Float32Array[]>> = {};
