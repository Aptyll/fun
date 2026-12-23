import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { ATTACKS } from '../hero/attacks';
import type { Move } from '../hero/moves';
import { draft } from '../render/draft';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { MapDef } from '../maps/map';
import { Skirt } from './skirt';

// The land answers: every strong move sends one short gust through what lies there. Grass leans away and swings back, loose leaves lift and settle elsewhere,
// still water gets one ring (all three in src/render/draft.ts), and a blade that goes round tears a low skirt off snow and sand (skirt.ts). Nothing glows and nothing rises above the knee.

const STRONG = 1.2; // power of a blow from which on the land feels it, see ATTACKS
const P = new THREE.Vector3();

export function answers(combat: Combat, pipe: Pipeline, glow: THREE.Object3D, map: () => MapDef) {
  const skirt = new Skirt(pipe);
  glow.add(skirt.mesh);
  const last = { move: '', at: -9 };
  combat.on('swing', ({ move, at, heading }) => {
    const A = ATTACKS[move as Move];
    const now = U.uTime.value, again = move === last.move && Math.abs(now - last.at) < 0.4; // a whirl strikes twice on its way round
    Object.assign(last, { move, at: now });
    if (again) return;
    if (!A || A.power < STRONG || A.arc <= 3) return;
    draft(now, at, A.reach * 1.7);
    if (A.ahead || A.placed) return; // what comes down from above throws up dust of its own
    skirt.raise(now, at, heading, A.reach * 0.8, map().id); map().brushed?.(at, A.reach * 0.8);
  });
  combat.on('act', ({ hero, move }) => { // a dodge parts what lies on its way, step by step
    if (move !== 'roll') return;
    const { heading } = hero as Fighter & { heading: number };
    for (const k of [0, 1, 2]) draft(U.uTime.value + k * 0.12, P.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(k * 1.2).add(hero.pos), 1.5);
  });
}
