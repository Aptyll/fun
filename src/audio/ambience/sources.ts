import { perLand } from '../../world/land';

/** Things in the world that make a sound when the hero is near. Maps fill this in while they build. */
export interface Source { kind: string; x: number; z: number }
export let SOURCES: Source[] = [];
perLand(() => SOURCES, (v) => { SOURCES = v; }, () => []);
/** Kinds without a voice in voices.ts stay silent, so any model name may be passed. */
export const sounds = (kind: string, x: number, z: number) => { SOURCES.push({ kind, x, z }); };
