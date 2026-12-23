import { type Grain, type Space, WET } from './grains';
import type { Texture } from './textures';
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

export const texture = (ctx: BaseAudioContext, name: Texture) => once(ctx, { make: 'texture', name });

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
