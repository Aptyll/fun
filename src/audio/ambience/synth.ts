import { type Grain, type Space, WET } from './grains';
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

/** Textures and echoes are kept, since maps share them. */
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
  const wet = WET[name], [dry, tail] = await Promise.all([buffer(ctx, { make: 'grain', name }), once(ctx, { make: 'echo', name: space })]);
  const off = new OfflineAudioContext(2, dry.length + (wet ? tail.length : 0), ctx.sampleRate), src = off.createBufferSource();
  src.buffer = dry;
  src.connect(off.destination);
  if (wet) {
    const room = off.createConvolver(), g = off.createGain();
    room.normalize = false; room.buffer = tail; g.gain.value = wet;
    src.connect(room).connect(g).connect(off.destination);
  }
  src.start();
  const out = await off.startRendering();
  let peak = 1e-6;
  for (let c = 0; c < 2; c++) for (const v of out.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  for (let c = 0; c < 2; c++) { const o = out.getChannelData(c); for (let i = 0; i < o.length; i++) o[i] *= 0.5 / peak; }
  return out;
}
