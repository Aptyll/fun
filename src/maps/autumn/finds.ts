import type { PropPlan } from '../../props/plan';
import type { Dresser } from '../../world/dress';
import { smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';

/**
 * What there is to break and find on the Amber Cliffs. Fights own the plaza, the road and the far west end, so breakables keep to the edges.
 * Chests: one in plain sight up the north path, one sealed by bells at the south lookout, one sealed by lanterns in the west,
 * one behind the ruined walls in the north west, where a heap of loose rubble closes the only way in.
 */
export const FINDS: PropPlan = {
  clutter: [
    [-3.4, -5.2, 1.5, 'crate jar bowl'], [4.2, 8.4, 1.4, 'jar jar barrel'],
    [-9.0, -8.6, 1.6, 'stack crate barrel'], [-11.8, 8.4, 1.4, 'crate barrel jar'],
    [-20.2, 0.6, 1.5, 'jar bowl jar crate'], [-24.4, 9.4, 1.5, 'barrel barrel crate'],
    [-25.6, -9.0, 1.6, 'stack jar bowl'], [-20.4, -15.4, 1.5, 'crate crate jar'], [-11.4, -13.8, 1.2, 'barrel jar'],
    [-27.4, 15.6, 1.7, 'stack crate bowl jar'], [-42.8, 12.4, 1.6, 'crate barrel jar'], [-37.8, -6.4, 1.5, 'jar jar bowl'],
    [-43.6, -3.2, 1.6, 'crate barrel'], [-55.8, -9.4, 1.7, 'stack barrel jar'],
    [-5.6, 14.0, 1.4, 'jar bowl'], [3.6, 14.0, 1.4, 'crate jar'], [-13.4, 18.4, 1.4, 'barrel crate'],
  ],
  rubble: [[-52.9, -15.4, 0.4, 1.35], [-51.5, -14.4, 2.0, 1.15]],
  chests: [
    { id: 'north', kind: 'chest', x: -17.6, z: -15.8, ry: 0.35 },
    { id: 'bells', kind: 'coffer', x: 2.6, z: 16.6, ry: -0.5, sealed: true, best: 'magic' },
    { id: 'lanterns', kind: 'chest', x: -55.2, z: -6.2, ry: 0.6, sealed: true, items: 3 },
    { id: 'hideaway', kind: 'coffer', x: -48.6, z: -19.4, ry: 0.1, best: 'rare' },
    { id: 'gatewarden', kind: 'coffer', x: -58.9, z: 8.7, ry: 1.0, sealed: true, items: 1, best: 'rare' }, // behind the gate the boss sets down, see src/boss
  ],
  puzzles: [
    { kind: 'bells', opens: 'bells', at: [[-7.6, 14.0, 0.3], [5.8, 9.0, 2.8], [-3.6, 18.0, 0.2]] },
    { kind: 'lanterns', opens: 'lanterns', at: [[-56.8, -13.0], [-47.4, -8.4], [-55.0, -1.2]], seconds: 9 },
  ],
};

/** 1 on trampled ground around chests, bells and lanterns, where no grass hides them, fading to 0. */
export const trodden = (x: number, z: number) => Math.max(0, ...SPOTS.map(([a, b, r]) => 1 - smooth(r * 0.6, r, Math.hypot(x - a, z - b))));
const SPOTS: [number, number, number][] = [
  ...FINDS.chests.map((c): [number, number, number] => [c.x + Math.sin(c.ry) * 0.5, c.z + Math.cos(c.ry) * 0.5, 1.8]),
  ...FINDS.puzzles.flatMap((p) => p.at.map(([x, z]): [number, number, number] => [x, z + 0.2, 1.1])),
];

/** Sun on the finds, so light draws the eye to them. */
export const FIND_POOLS: SunPool[] = [[-17.4, -15.4, 2.6, 0.85], [2.8, 16.8, 2.6, 0.9], [-55.0, -5.6, 3.0, 0.9], [-48.6, -18.8, 2.8, 0.85], [-51.8, -14.2, 2.0, 0.6], [-56.6, -12.6, 1.8, 0.65], [-47.4, -8.0, 1.8, 0.65]];

/** Ruined walls and boulders round the hidden coffer. The rubble in FINDS fills the gap they leave. */
export function hideaway(D: Dresser) {
  D.wall('wall1', -43.0, -18.6, 1.45, 1.15);
  D.ruin('rockpile', -43.6, -22.2, 1.0, 1.1, -0.1, 1.3);
  D.wall('wall0', -54.2, -18.4, 1.75, 1.05);
  D.ruin('rockpile', -53.8, -21.2, 2.4, 0.9, -0.1, 1.1);
  D.ruin('block2', -44.3, -15.2, 0.6, 1, -0.1, 0.8);
  D.ruin('pillar_broken', -50.0, -13.6, 0.3, 1, -0.1, 0.95);
}
