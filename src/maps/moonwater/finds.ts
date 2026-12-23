import { around, type PropPlan } from '../../props/plan';
import { heightAt } from '../../world/layout';
import { SHELF_CHESTS } from './shelfplan';
import type { SunPool } from '../../world/light';
import { at, level, MOON_POOLS, TURN, uv } from './plan';

/** Group of breakables in garden axes. */
const group = (u: number, v: number, spread: number, what: string): PropPlan['clutter'][number] => [...at(u, v), spread, what];
/** Place and facing in garden axes; 0 faces the camera side of the terraces. */
const spot = (u: number, v: number, turn: number) => { const [x, z] = at(u, v); return { x, z, ry: TURN + turn }; };

/**
 * What there is to break and find in the flooded gardens. Gardeners' crates and jars, never the flower urns, which belong to the garden.
 * Chests: one at the end of the upper walk, one by the fountain court sealed by lanterns, one on the drowned lawn that opens for the moonflowers,
 * and one behind the fallen aqueduct in the far west.
 */
export const FINDS: PropPlan = {
  dry: (x, z) => level(...uv(x, z)) - heightAt(x, z) < 0.03,
  clutter: [
    group(5.0, -4.6, 1.6, 'crate barrel jar'), group(4.6, 4.4, 1.6, 'jar jar bowl'), group(-15.6, 5.2, 1.5, 'crate jar'), group(-28.0, 5.4, 1.5, 'stack bowl'),
    group(-40.8, -6.6, 1.5, 'jar bowl barrel'), group(-48.8, 14.2, 1.7, 'stack barrel jar'), group(-40.8, 7.2, 1.3, 'crate jar'),
    group(-16.0, -16.6, 1.7, 'crate barrel jar'), group(-26.6, -16.6, 1.7, 'barrel barrel bowl'), group(-29.4, -11.6, 1.4, 'stack jar'), group(-41.0, -16.0, 1.6, 'crate jar jar'),
    group(-14.8, 11.0, 1.7, 'crate barrel'), group(-35.0, 11.6, 1.5, 'jar jar bowl'), group(-28.0, 17.2, 1.6, 'crate barrel'), group(-1.6, 9.6, 1.6, 'jar bowl'),
  ],
  rubble: [],
  chests: [
    { id: 'walk', kind: 'chest', ...spot(-4.4, -12.6, -0.6) },
    { id: 'court', kind: 'chest', ...spot(-30.2, -7.9, -0.2), sealed: true, items: 3 },
    { id: 'lawn', kind: 'coffer', ...spot(-32.6, 16.6, 0.3), sealed: true, best: 'magic' },
    ...SHELF_CHESTS,
    { id: 'aqueduct', kind: 'coffer', ...spot(-46.6, -16.4, 0.2), best: 'rare' },
  ],
  puzzles: [
    { kind: 'lanterns', opens: 'court', at: [at(-41.8, -2.8), at(-34.4, 8.0), at(-26.8, 3.0)], seconds: 9 },
    { kind: 'moonflowers', opens: 'lawn', at: [at(-5.5, 12.5), at(-14.0, 9.6), at(-20.8, 11.7)] },
  ],
};

/** Where flowers and grass leave the finds in view. */
export const trodden = around(FINDS);

/** Moonlight on the finds. */
export const FIND_POOLS: SunPool[] = [...MOON_POOLS, ...([[-4.4, -12.2, 2.4, 0.9], [-30.2, -7.2, 2.2, 0.85], [-32.4, 17.0, 2.6, 0.9], [-46.6, -15.8, 2.6, 0.9]] as const).map(([u, v, r, k]): SunPool => [...at(u, v), r, k])];
