import * as THREE from 'three';
import type { CanyonPlan } from '../../world/canyon';
import { type Causeway, deck } from '../../world/causeway';
import type { Lamp } from '../../world/dress';
import { type Layout, type P2, smooth } from '../../world/layout';
import { along, type GlowPool, type SunPool } from '../../world/light';
import type { Haunt } from '../../social/haunts';
import type { Cues } from '../../village/cues';
import type { Home, VillageDef } from '../../village/plan';
import made from './holds.json';
import marks from './marks.json';

// Hearthwick from above. Homes stand in a ring round the great lamp. Each is two hoods with an open way between them that points at the lamp, so
// its light passes through and throws the family's picture on the ground behind. Roads come in from the south and leave in the north, west and east.

/** The market square around the great lamp. Its houses begin where it ends. */
export const SQUARE = { x: 0, z: 0, r: 7.5 };
/** The small fire where the baker waits while the village is dark. */
export const FIRE = { x: 4.7, z: 4.3 };
/** Room for a caravan's wagon, 7 by 5 m, kept free of everything else. */
export const WAGON = { x: -14.2, z: 3.4, heading: Math.PI / 2 };
/** Bridges, where a road meets the cliff. `heading` points out of the town. The south one leads to the Gatewarden's gate, the north one to Bellfrost. */
export const CROSSINGS = { autumn: { x: 0, z: 31, heading: 0 }, bellfrost: { x: 9, z: -26.4, heading: Math.PI } } satisfies Record<string, Causeway>;

type V3 = [number, number, number];
/** A house, standing on the middle of its floor. Everything but x and z is in its own metres: +z is its front. */
export interface House {
  id: string; kit: string; model: string; x: number; z: number; ry: number;
  /** Size of its walls, across and front to back, and how high the floor lies. */
  w: number; d: number; y?: number;
  /** x and z of the doorway's middle, its width and height, and which door hangs in it. */
  door?: [x: number, z: number, w: number, h: number, leaf: string];
  chimneys: V3[];
  /** Where nobody can walk: [x, z, w, d, height]. */
  walls: [number, number, number, number, number][];
}

export const HOUSES: House[] = [
  { id: 'smithy', kit: 'hold_smithy', model: 'smithy', x: 23.4, z: 7.4, ry: -0.08, w: 6.4, d: 2.4, chimneys: [], walls: [[0, -1.2, 6.2, 2.3, 2.8]] },
  { id: 'keep', kit: 'hold_keep', model: 'keep', x: -24, z: 7.4, ry: 0.08, w: 6.2, d: 5.6, chimneys: [], walls: [[0, 0, 5.8, 5.2, 4.1]] },
  { id: 'chapel', kit: 'hold_chapel', model: 'chapel', x: -26.4, z: -9.4, ry: 0.1, y: 0.8, w: 5.4, d: 7.2, door: [0, 3, 1.5, 2.75, 'chapel_door'], chimneys: [], walls: [[0, 0, 4.8, 6.8, 3.5]] },
];
export const house = (id: string) => HOUSES.find((h) => h.id === id)!;

/** A home: two hoods either side of its way. It stands on the middle of the way; +z points at the lamp and the mark hangs at -z. */
export interface Hold { id: string; x: number; z: number; ry: number; /** Across both hoods, and along the way. */ w: number; d: number; /** Side of the bigger, warm hood: 1 is +x. */ warm: 1 | -1 }
/** Width of the way, and metres kept clear behind a home for its picture. */
export const WAY = 2.5, PICTURE = 7;
/** `a`: degrees from east over north, seen from the lamp. `r`: metres from it. */
const hold = (id: string, a: number, r: number, w: number, d: number, warm: 1 | -1): Hold => { const q = (a * Math.PI) / 180, x = r * Math.cos(q), z = -r * Math.sin(q); return { id, x, z, ry: Math.atan2(-x, -z), w, d, warm }; };
export const HOLDS: Hold[] = [
  hold('loaf', 97, 13, 9, 7, 1), hold('kettle', 147, 16, 12, 8, 1), hold('foxes', 230, 14.5, 9, 7, 1), hold('unfinished', 28, 14.5, 9, 7, -1), hold('hare', 305, 15.5, 8, 7, -1),
];
export const home = (id: string) => HOLDS.find((h) => h.id === id)!;

/** A place in the world from one in a house's own metres. */
export function at(h: { x: number; z: number; ry: number }, x: number, z: number): P2 {
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  return [h.x + x * c + z * s, h.z - x * s + z * c];
}

/** Where the unfinished house is made: the steam box, the ring for the rope and its drum. */
export const YARD = (() => { const h = home('unfinished'), [x, z] = at(h, 5.7, 0.4); return { x, z, ry: h.ry, w: 5, d: 9 }; })();

/** Small places people keep clear about their homes: whose, where in its own metres, how wide. Posy's own house and the lantern rail, the letter rack, the kitchen garden, the smith's floor, the ground before the storehouse. */
const KEPT = ([['foxes', -4.1, -4.9, 1.5], ['foxes', -5.3, -2.1, 1.9], ['hare', 3.9, -0.4, 1.8], ['hare', 5.2, -3.4, 2.1], ['smithy', 0, 0.6, 3.6], ['keep', 0, 3.6, 2.6]] as const).map(([id, x, z, r]) => { const [px, pz] = at(HOLDS.find((h) => h.id === id) ?? house(id), x, z); return { x: px, z: pz, r }; });
export const kept = (x: number, z: number) => KEPT.some((k) => Math.hypot(x - k.x, z - k.z) < k.r);

/** How bare people have trodden the ground, 0 to 1: about their homes, on the way to the door, and behind, where everybody comes to see whose sign lies there. */
export function trodden(x: number, z: number): number {
  const inYard = (() => { const c = Math.cos(YARD.ry), s = Math.sin(YARD.ry), dx = x - YARD.x, dz = z - YARD.z; return Math.hypot((dx * c - dz * s) / 3.6, (dx * s + dz * c) / 5.6); })();
  let k = smooth(1.2, 0.75, inYard);
  for (const q of KEPT) k = Math.max(k, smooth(1.25, 0.8, Math.hypot(x - q.x, z - q.z) / q.r));
  for (const h of HOLDS) {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = x - h.x, dz = z - h.z, across = dx * c - dz * s, along = dx * s + dz * c;
    if (Math.hypot(across, along) > 15) continue;
    const by = Math.hypot(across / (h.w / 2 + 1.7), along / (h.d / 2 + 1.7)), behind = Math.hypot(across / 5, (along + h.d / 2 + PICTURE / 2) / (PICTURE / 2 + 1));
    k = Math.max(k, smooth(1.2, 0.8, by), smooth(1.15, 0.7, behind) * 0.85);
  }
  return k;
}

export const FORGE = { x: 16.1, z: 8.6, ry: -0.08 };
/** Before the forge, so that whoever works at it faces the street. */
export const ANVIL = { x: at(FORGE, 1.9, 2.0)[0], z: at(FORGE, 1.9, 2.0)[1], ry: FORGE.ry };
export const WELL = { x: -7.6, z: 2.9, ry: 0.3 }; // clear of the beam that carries the foxes' sign, which bleached its roof at night
export const BOARD = { x: -3.9, z: 19.2, ry: 0.12 };
export const POSTBOX = { x: 3.3, z: 17.4, ry: -0.4 };
/** Market stalls. Whoever sells stands behind the counter, at -z. */
export const STALLS = [{ k: 0, x: -5.6, z: 23.4, ry: 0.28 }, { k: 1, x: 9.8, z: 5.4, ry: -0.16 }, { k: 2, x: 5.5, z: 23.2, ry: -0.2 }];
/** Benches seat two and are looked at from the front, except those by the fire. */
export const BENCHES = [{ x: -6.6, z: 19.6, ry: 0.3 }, { x: -9.9, z: 4.7, ry: 0.9 }, { x: -22, z: -4.8, ry: 0.1 }, { x: 25.4, z: 2.6, ry: -0.2 }];
export const TABLES = [{ x: -10, z: -2.7, ry: 0.4 }];
/** The long table laid for forty, bent round the great lamp from north to west so that everybody can see it. Angles in degrees from east over north, as in tools/blender/supper.py. */
export const SUPPER = { from: 78, to: 172, benches: [5.13, 7.11], r: 6.12, seats: 20 };
const round = (r: number, a: number): P2 => [r * Math.cos((a * Math.PI) / 180), -r * Math.sin((a * Math.PI) / 180)];
/** Every metre or so along the table and its benches, to keep the hero out. */
export const SUPPER_BLOCKS: P2[] = [...SUPPER.benches, SUPPER.r].flatMap((r) => { const n = Math.ceil((r * (SUPPER.to - SUPPER.from) * Math.PI) / 180 / 0.75); return Array.from({ length: n + 1 }, (_, i) => round(r, SUPPER.from + 1.5 + ((SUPPER.to - SUPPER.from - 3) * i) / n)); });
/** The crate beside that fire on which Nell kneads: `ry` points from her to the flames, so they light her face. `h` is its height. */
export const TROUGH = { x: 4.12, z: 2.55, ry: 0.31, h: 0.47 };
export const LOGS = [0.35, 2.5, 4.5].map((a) => ({ x: FIRE.x + Math.sin(a) * 1.75, z: FIRE.z + Math.cos(a) * 1.75, ry: a }));

/** Level ground under every house, and the rise the chapel stands on. */
const relief = (x: number, z: number, h: number) => {
  for (const b of [...HOUSES, ...HOLDS, { ...FORGE, w: 3, d: 2, y: 0 }]) {
    const d = Math.hypot(x - b.x, z - b.z), r = Math.hypot(b.w, b.d) / 2;
    if (d < r + 3.5) { const y = 'y' in b ? b.y ?? 0 : 0; h += (y - h) * smooth(r + 3.5, r + 0.3, d); }
  }
  return h;
};

export const LAYOUT: Layout = {
  outline: [
    [-30, -18], [-20, -21], [-10, -25], [0, -26], [5, -26.5], [9, -27], [13, -26], [20, -22], [28, -19], [34, -13], [37, -5],
    [36.5, 4], [35, 12], [29, 20], [20, 25.5], [10, 27.5], [4, 30.5], [0, 31.5], [-4, 30.5], [-11, 27], [-21, 24.5], [-29, 18], [-33, 8], [-33.5, -6],
  ],
  teleporter: [31, -1.2],
  plazas: [SQUARE],
  paths: [
    { w: 2.5, pts: [[0, 33], [0.3, 26], [-0.4, 18], [0, 10], [0, 4]] },
    { w: 2.5, pts: [[2, -4], [6.6, -11], [9, -18], [9, -29]] },
    { w: 2.1, pts: [[5, 1], [13, 2.2], [22, 1], [31, -1.2]] },
    { w: 1.8, pts: [[-5, 0], [-16, -0.6], [-24.6, -3.4]] },
    { w: 1.5, pts: [[-19, -1.4], [-20.4, 5], [-23.4, 12]] },
    { w: 1.7, pts: [[13, 2.2], [15.6, 7], [19.4, 11.4], [25, 11]] },
    ...HOLDS.map((h) => ({ w: 1.7, pts: [at(h, 0, -h.d / 2), at(h, 0, h.d / 2), at(h, 0, Math.hypot(h.x, h.z) - 6)] })),
  ],
  relief, ledges: Object.values(CROSSINGS).map(deck),
};

/** Real lights: by the inn's porch, over the anvil and at the storehouse. */
export const LAMPS: Lamp[] = [[4.6, -9.6, 2.6], [19.8, 11.6, 0.4], [-20.2, 10.8, 2.7]];
export const LANTERNS: Lamp[] = [[3.5, 14.6, 2.7], [-3.5, 24, 0.3], [3.5, 25.6, 2.8], [-3.6, 28.6, 0.4], [5.6, -18.6, 0.2], [12.2, -21.6, 2.9], [-17.8, 1.4, 2.5], [-21.4, -6.4, 3.4], [18.9, -0.5, 0.4], [25.4, -3.6, 0.3], [27.8, 9.4, 2.6]];
/** How far the light hangs from the foot of a street lamp, sideways and up. */
export const LAMP_REACH: [number, number] = [0.62, 2.18];

/** Poles for the lines of flags and lanterns, and which are joined. */
export const POLES: P2[] = [[12.4, 4.9], [16, 11.8]];
export const LINES: P2[] = [[0, 1]];

export const SUN_POOLS: SunPool[] = [
  [0, 1, 8.5, 0.95], [0, 14, 4, 0.85], [0, 26, 4.6, 0.95], [9, -15, 3.4, 0.8], [9, -23, 4.2, 0.95], [22, 11.4, 5, 0.9], [-23.6, 11.4, 4.4, 0.85], [-25.6, -3.6, 4.6, 0.95], [30.6, -1.4, 5, 0.95], [-14, 3.4, 4, 0.75], [27, 14, 3.6, 0.7], [-6, 21, 4, 0.8],
  ...HOLDS.flatMap((h): SunPool[] => [[...at(h, 0, h.d / 2 + 1.5), 3.6, 0.9], [...at(h, 0, -h.d / 2 - PICTURE / 2), 3.6, 0.7]]),
  ...along([[[8, 1.4], [28, 0]], [[-6, 0], [-22, -2.6]]], 3, 0.6),
];

/** What the open rooms and the windows throw out onto the ground before them: the fire's colour, brightest at the sill. */
export const ROOM_LIGHT: GlowPool[] = HOLDS.filter((h) => h.id !== 'unfinished').flatMap((h): GlowPool[] => [
  ...((made[h.id as keyof typeof made] as { panes?: number[][] }).panes ?? []).map(([x, z]): GlowPool => [...at(h, x, z), 2.1, new THREE.Color(1.0, 0.42, 0.13).multiplyScalar(3.2)]), // the one window at the back of each hand
  [...at(h, h.warm * 2.5, 0.5), 4.4, new THREE.Color(1.0, 0.41, 0.12).multiplyScalar(6.5)], [...at(h, h.warm * -1.8, 0), 2.6, new THREE.Color(1.0, 0.42, 0.13).multiplyScalar(3)],
]);

const SOUTH = 0, seat = (b: { x: number; z: number; ry: number }, x: number, z: number, kind: Haunt['kind'], turn = 0): Haunt => { const [px, pz] = at(b, x, z); return { x: px, z: pz, heading: b.ry + turn, kind }; };
const towards = (x: number, z: number, [tx, tz]: P2, kind: Haunt['kind']): Haunt => ({ x, z, heading: Math.atan2(tx - x, tz - z), kind });
/** Where people spend their time. `heading` 0 faces the camera. */
export const HAUNTS: Haunt[] = [
  ...BENCHES.flatMap((b) => [-0.42, 0.42].map((x) => seat(b, x, 0.05, 'bench'))),
  ...LOGS.map((l) => towards(l.x, l.z, [FIRE.x, FIRE.z], 'fire')),
  ...STALLS.flatMap((s) => [seat(s, -0.5, 1.5, 'stall', Math.PI), seat(s, 0.7, 1.6, 'stall', Math.PI)]),
  ...TABLES.flatMap((t) => [0, 1, 2, 3].map((k) => { const a = (k / 4) * Math.PI * 2 + 0.5, [x, z] = at(t, Math.cos(a) * 1.05, -Math.sin(a) * 1.05); return towards(x, z, [t.x, t.z], 'meal'); })),
  seat(FORGE, 0, 1.6, 'smith', Math.PI), seat(house('smithy'), -1.4, 2.6, 'smith', Math.PI), seat(home('loaf'), 0.6, 4.4, 'oven', Math.PI),
  towards(WELL.x + 0.9, WELL.z + 1.3, [WELL.x, WELL.z], 'well'), towards(WELL.x - 1.5, WELL.z + 0.5, [WELL.x, WELL.z], 'well'), seat(BOARD, -0.4, 1.1, 'board', Math.PI), seat(BOARD, 0.6, 1.2, 'board', Math.PI), seat(POSTBOX, 0, 0.9, 'post', Math.PI),
  towards(-3, -2.4, [0, 0], 'lamp'), towards(2.6, -3.4, [0, 0], 'lamp'), towards(-2.4, 3.4, [0, 0], 'lamp'),
  // every third place at the long table, so there is always room left
  ...SUPPER.benches.flatMap((r, side) => Array.from({ length: 7 }, (_, i) => { const [x, z] = round(r, SUPPER.from + ((side + 0.5 + i * 3) * (SUPPER.to - SUPPER.from)) / SUPPER.seats); return towards(x, z, round(SUPPER.r, SUPPER.from + ((side + 0.5 + i * 3) * (SUPPER.to - SUPPER.from)) / SUPPER.seats), 'meal'); })),
  // small groups who talk
  towards(3.4, -4.4, [4.4, -4], 'talk'), towards(5.4, -3.6, [4.4, -4], 'talk'), towards(20.4, 0, [21.4, 0.7], 'talk'), towards(22.4, 1.2, [21.4, 0.7], 'talk'), towards(2.2, 16.6, [1.8, 17.8], 'talk'), towards(1.6, 19, [1.8, 17.8], 'talk'),
  { x: 23, z: 11.4, heading: SOUTH, kind: 'talk' }, { x: -24.4, z: -4, heading: SOUTH, kind: 'talk' },
];

/** What the shopkeepers keep, and where they stand: never under a roof or an awning, which would hide them from the camera. */
export const KEEPERS = {
  smith: seat(FORGE, 1.9, 1.05, 'smith'),
  innkeeper: seat(home('kettle'), 0.7, 4.8, 'talk'),
  storekeeper: seat(house('keep'), 2.1, 3.5, 'talk'),
  trader: seat(STALLS[1], -1.8, 0.85, 'stall', -0.25),
};

/** Each family's sign, as a path in a square of 100. The same file cuts the boards in tools/blender/holds.py. */
const MARK: Record<string, string> = { ...marks, unfinished: 'M50 8 L90 50 L50 92 L10 50 Z' }; // the uncut square stands on its corner in the mist, as its board looks from here; upright it looked like a hole in the picture
const homes: Home[] = [
  ...HOLDS.map((h): Home => { const [x, z] = at(h, h.warm * 0.4, 0), [cx, cz] = at(h, h.warm * (h.w / 2 - 1.6), -h.d / 4); return { id: h.id, x: h.x, z: h.z, r: h.w / 2 + 0.6, door: { x, z, heading: h.ry - (h.warm * Math.PI) / 2 }, chimney: [cx, 4.4, cz], mark: { shape: MARK[h.id], power: h.id === 'unfinished' ? 0.5 : 1, pale: h.id === 'unfinished', at: at(h, 0, -h.d / 2 - 3.4) } }; }),
  ...HOUSES.map((h): Home => ({ id: h.id, x: h.x, z: h.z, r: Math.hypot(h.w, h.d) / 2 + 0.9, ...(h.door && (() => { const [x, z] = at(h, h.door[0], h.door[1] + 1); return { door: { x, z, heading: h.ry } }; })()) })),
];
/** Height of the flame in the great lamp. */
export const FLAME = 5.55;
/** First its own house, then three signs, then nothing for six seconds, then a lantern on the road. src/scenes/homecoming.ts films it. */
export const CUES: Cues = { catch: 7, front: [[7, 0], [9, 1], [25, 1], [32, 1.3], [63, 1.34], [81, 2]], signs: [['loaf', 10], ['kettle', 11.3], ['foxes', 13.2], ['hare', 22], ['unfinished', 24]], doors: 33, end: 63 };
export const VILLAGE: VillageDef = { lamp: [0, FLAME, 0], near: 3.4, first: 'loaf', homes, cues: CUES, stands: { barnaby: [-2.9, 3.6, 0.4] } };

export const CRAGS: CanyonPlan['crags'] = [
  { k: 'crag1', x: -9, y: -16, z: -54, ry: 0.15 }, { k: 'crag2', x: 58, y: -8, z: -22, ry: 0.5 }, { k: 'crag1', x: -46, y: -12, z: -46, ry: 2.7 }, { k: 'crag0', x: -58, y: -9, z: -6, ry: 0.5 },
  { k: 'crag0', x: 40, y: -30, z: -44, ry: -0.35, s: 0.8, trees: 5, top: 'court', ts: 0.5, tr: -0.5 }, { k: 'crag1', x: 76, y: -26, z: -58, ry: -0.4, trees: 9 },
  { k: 'needle', x: 24, y: -36, z: -62, ry: 1, s: 0.8, trees: 2 }, { k: 'crag0', x: -26, y: -38, z: -76, ry: 0.2, s: 0.8, trees: 7, top: 'court', ts: 0.48, tr: 0.35 },
  { k: 'crag2', x: -70, y: -32, z: -62, ry: 0.3, s: 0.9, trees: 7, top: 'tower1', ts: 0.55, tr: 0.2 }, { k: 'crag0', x: 34, y: -48, z: -96, ry: 0.4, s: 0.8, trees: 9, top: 'tower0', ts: 0.5, tr: 0.4 },
  { k: 'crag1', x: 62, y: -46, z: -100, ry: 0.3, trees: 12 }, { k: 'crag2', x: -46, y: -47, z: -102, ry: -0.3, s: 0.8, trees: 7, top: 'tower0', ts: 0.5, tr: 0.1 }, { k: 'needle', x: 2, y: -46, z: -108, ry: 0.2, trees: 3 },
];
export const ROADS: CanyonPlan['roads'] = [{ a: [30, -49, -93], b: [-20, -40, -80], gap: [0.38, 0.58] }, { a: [-32, -39.5, -78], b: [-43, -47.5, -98] }, { a: [46, -33, -47], b: [66, -38, -56], gap: [0.42, 0.75] }];
