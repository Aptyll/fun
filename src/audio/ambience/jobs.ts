import type { Grain, Space } from './grains';
import { take } from './ring';
import { weave, type Woven } from './textures';

export type Job = { make: 'texture'; name: Woven } | { make: 'grain'; name: Grain; space: Space };
export const make = (job: Job, sr: number): Float32Array<ArrayBuffer>[] =>
  (job.make === 'texture' ? [weave(job.name, sr)] : take(job.name, job.space, sr)) as Float32Array<ArrayBuffer>[];
