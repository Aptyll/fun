import { type Job, make } from './jobs';

addEventListener('message', ({ data: { id, job, sr } }: MessageEvent<{ id: number; job: Job; sr: number }>) => {
  const out = make(job, sr);
  postMessage({ id, out }, { transfer: out.map((d) => d.buffer) });
});
