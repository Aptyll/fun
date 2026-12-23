import type { Encounter } from '../../enemies/enemies';

/** Fights along the road west, on the flatter ground where warnings are easy to read and no rock hides them. The arrival point stays quiet. */
export const ENCOUNTERS: Encounter[] = [
  // past the arch: one Dunedelver, to learn to watch the ground
  { at: [-9.6, 5.8], wake: 6, waves: [[{ kind: 'dunedelver', x: -11, z: 4.8 }]] },
  // by the camp: one Galewing off the ship
  { at: [-22, 5.6], wake: 6, waves: [[{ kind: 'galewing', x: -24.4, z: 4, life: { does: 'preen', way: 1.25 } }], [{ kind: 'dunedelver', x: -23.6, z: 6.4 }, { kind: 'galewing', x: -24.8, z: 3 }]] },
  // behind the ship, for those who look; west of its sails, which would hide the fight from the camera
  { at: [-22.4, -18.8], wake: 5.5, level: 2, waves: [[{ kind: 'galewing', x: -20.6, z: -20.4 }, { kind: 'dunedelver', x: -21, z: -18 }], [{ kind: 'dunedelver', x: -24, z: -17.4 }, { kind: 'galewing', x: -23.4, z: -20 }]] },
  // the open road: gusts carry the hero over the mounds
  { at: [-35, 4], wake: 6, level: 2, waves: [[{ kind: 'dunedelver', x: -36.6, z: 2.6 }, { kind: 'galewing', x: -38, z: 5 }], [{ kind: 'dunedelver', x: -33, z: 5.4 }, { kind: 'dunedelver', x: -39.4, z: 3 }, { kind: 'galewing', x: -38.4, z: 4.6 }]] },
  // the far west, before the hoodoos
  {
    at: [-54.4, -1], wake: 6.5, level: 2, waves: [
      [{ kind: 'dunedelver', x: -55.6, z: 1 }, { kind: 'dunedelver', x: -57, z: -3 }],
      [{ kind: 'galewing', x: -58, z: 1.6 }, { kind: 'galewing', x: -53, z: -4 }, { kind: 'dunedelver', x: -57, z: -3 }],
      [{ kind: 'dunedelver', x: -56.6, z: -1, elite: true, power: 'smouldering' }, { kind: 'galewing', x: -58.4, z: -2 }],
    ],
  },
];
