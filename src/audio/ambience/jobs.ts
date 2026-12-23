import { echo, type Grain, type Space, strike } from './grains';
import { weave, type Woven } from './textures';

export type Job = { make: 'texture'; name: Woven } | { make: 'grain'; name: Grain } | { make: 'echo'; name: Space };
export const make = (job: Job, sr: number): Float32Array<ArrayBuffer>[] =>
  (job.make === 'texture' ? [weave(job.name, sr)] : job.make === 'grain' ? [strike(job.name, sr)] : echo(job.name, sr)) as Float32Array<ArrayBuffer>[];
