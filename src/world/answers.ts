import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { ATTACKS } from '../hero/attacks';
import type { Move } from '../hero/moves';
import { draft } from '../render/draft';
import { U } from '../render/material';
import { LITTER, type CombatFx } from './combatfx';

// The land answers: every strong move sends one short gust through what lies there. Grass leans away and swings back, loose leaves lift and settle elsewhere,
// still water gets one ring (all three in src/render/draft.ts), and snow and sand puff up in their own colour, which is done here. Nothing glows and nothing rises above the knee.

const STRONG = 1.2; // power of a blow from which on the land feels it, see ATTACKS
const P = new THREE.Vector3(), V = new THREE.Vector3(), COLOR = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);

export function answers(combat: Combat, fx: CombatFx, map: () => string) {
  const blow = (at: THREE.Vector3, reach: number, powder: boolean) => {
    draft(U.uTime.value, at, reach);
    const land = LITTER[map()] ?? LITTER.autumn;
    if (!powder || land.leaf) return; // where leaves lie, they tell it better than dust
    COLOR.copy(land.dust).lerp(WHITE, 0.25);
    for (let i = 0, n = Math.round(reach * 5); i < n; i++) {
      const a = ((i + Math.random()) / n) * 6.283, x = Math.cos(a), z = Math.sin(a), go = reach * (0.8 + Math.random() * 0.9);
      fx.puff(P.set(at.x + x * reach * 0.45, at.y + 0.04, at.z + z * reach * 0.45), V.set(x * go, 0.08 + Math.random() * 0.16, z * go), 0.4 + Math.random() * 0.4, 0.4 + Math.random() * 0.5, COLOR);
    }
  };
  const last = { move: '', at: -9 };
  combat.on('swing', ({ move, at }) => {
    const A = ATTACKS[move as Move];
    const now = U.uTime.value, again = move === last.move && Math.abs(now - last.at) < 0.4; // a whirl strikes twice on its way round
    Object.assign(last, { move, at: now });
    if (again) return;
    if (A && A.power >= STRONG && A.arc > 3) blow(at, A.reach * 1.7, !A.ahead && !A.placed); // what comes down from above throws up dust of its own
  });
  combat.on('act', ({ hero, move }) => { // a dodge parts what lies on its way, step by step
    if (move !== 'roll') return;
    const { heading } = hero as Fighter & { heading: number };
    for (const k of [0, 1, 2]) draft(U.uTime.value + k * 0.12, P.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(k * 1.2).add(hero.pos), 1.5);
  });
}
