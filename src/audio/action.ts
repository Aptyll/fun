import type { Combat, Hit } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { MapDef } from '../maps/map';
import type { PropTell } from '../props/props';
import type { Surface } from '../world/combatfx';
import { pathDist, TELEPORTER } from '../world/layout';
import { mixer } from './mixer';
import { sounds, type SoundName } from './sounds';

const SWINGS: Record<string, SoundName> = { slash: 'swing.light', backslash: 'swing.light', slam: 'swing.heavy', whirl: 'swing.spin', leap: 'swing.heavy', wave: 'swing.heavy',
  reap: 'swing.heavy', fell: 'swing.heavy', nick: 'swing.light', flick: 'swing.light', flurry: 'swing.light', pierce: 'swing.light' };
/** Semitones. A slim blade whistles, a broad one drones. */
const PITCH: Record<string, number> = { backslash: 1.5, reap: -4, fell: -3, nick: 4, flick: 5.5, flurry: 5, pierce: 7 };
const BREAKS: Record<Surface, SoundName> = { metal: 'break.metal', stone: 'break.stone', leaf: 'break.leaf', ember: 'break.wood', arcane: 'break.arcane', wood: 'break.wood', clay: 'break.pot', ice: 'break.stone', lily: 'break.leaf', petal: 'break.leaf' };
/** Surfaces that borrow another one's recording, with their pitch in semitones. */
const BORROWED: Partial<Record<Surface, [SoundName, number]>> = { ice: ['hit.stone', 6], lily: ['hit.leaf', -4], petal: ['hit.leaf', 3] };
const SPARED = new Set(['gatewarden', 'heron', 'snuffer', 'harbour', 'bellwether']); // beaten without breaking
const LANDING = 0.38; // seconds into a dodge when the feet are down again

const CALL = [0, 5, 7]; // semitones from A to D and E: the call that opens Amber Road

/** Chests, breakables and puzzles: what they tell, made audible. */
export const propSounds: PropTell = (what, at, { kind, note = 0 }) => {
  switch (what) {
    case 'break': sounds.play(kind === 'pot' ? 'break.pot' : kind === 'rubble' ? 'break.stone' : 'break.wood', { at }); break;
    case 'creak': sounds.play('chest.creak', { at }); break;
    case 'open': sounds.play('chest.open', { at }); break;
    case 'shut': sounds.play('chest.shut', { at }); break;
    case 'bell': sounds.play('puzzle.bell', { at, pitch: CALL[note] }); break;
    case 'lantern': sounds.play('puzzle.lantern', { at, pitch: CALL[note] }); break;
    case 'wrong': sounds.play('puzzle.wrong', { at, delay: 0.25 }); break;
    case 'out': sounds.play('puzzle.out', { at }); break;
    case 'bloom': sounds.play('puzzle.bell', { at, pitch: CALL[note] + 12, gain: -5 }); break;
    case 'turn': sounds.play('puzzle.lantern', { at, pitch: -5 }); break;
    case 'whirl': sounds.play('swing.spin', { at, pitch: -5 }); break;
    case 'solved': sounds.play('puzzle.solved', { at, delay: 0.35 }); break;
  }
};

/** Gives the hero and every fight their sounds, by listening in on them. Loot makes its own, in world/combatfx.ts, and props use `propSounds`. */
export class ActionSounds {
  private cutting = false;
  private rolled = -1; // seconds since the dodge began
  private slipped = false; // the air of one blow is enough for each dodge
  private stride = 0;
  private health: number;
  private clock = 0;
  private lastBlow = -1;
  private together = 0; // blows that landed in the same instant as the one before

  constructor(private hero: Hero, fight: Combat) {
    this.health = hero.health.current;
    fight.on('act', ({ move }) => {
      this.rolled = -1;
      if (move === 'roll') { sounds.play('dodge'); this.rolled = 0; this.slipped = false; }
      if (move === 'guard') { sounds.play('swing.heavy', { pitch: -3 }); sounds.play('puzzle.lantern', { pitch: -7, gain: -4 }); }
      if (move === 'fall') { sounds.play('fall'); mixer.duck('music', 3, 2); }
      if (move === 'rise') sounds.play('rise');
    });
    fight.on('swing', ({ move, at }) => { 
      if (move === 'slam' || move === 'leap') sounds.play('slam', { at });
      if (move === 'fell') sounds.play('slam', { at, pitch: -3, gain: 1.5 });
      if (move === 'wave') sounds.play('wave');
    });
    fight.on('evade', ({ target }) => { if (target === hero && this.rolled >= 0 && !this.slipped) { this.slipped = true; sounds.play('swing.light', { pitch: 7, gain: 2 }); } });
    fight.on('narrow', (f) => { if (f === hero) sounds.play('puzzle.lantern', { pitch: 7, gain: -3 }); }); // a small bright chime
    fight.on('hit', (h) => this.blow(h));
    fight.on('break', ({ target, at }) => { // a deep thud and, as it reels, one clear low bell: strike now
      const big = target.weight === Infinity;
      sounds.play('slam', { at, pitch: big ? -5 : -2, gain: big ? 2 : -1 });
      sounds.play('puzzle.bell', { at, pitch: big ? -12 : -7, gain: big ? 1 : -3, delay: 0.05 });
    });
  }

  private blow({ target, at, power, fatal, crit, echo, lingering, lost, turned }: Hit) {
    if (target === this.hero) { if (lost > 0) sounds.play('hurt', { gain: power > 1.4 ? 2 : 0 }); return; } // nothing lost: a shield took it
    // a sweep through a crowd should sound wide, not five times as loud
    this.together = this.clock - this.lastBlow < 0.06 ? this.together + 1 : 0;
    this.lastBlow = this.clock;
    const prop = target.side === 'prop', gain = (lingering ? -14 : echo ? -6 : 0) - (prop ? 4 : 0) - Math.min(9, this.together * 3);
    const [name, pitch] = turned ? ['hit.metal' as const, 4] : BORROWED[target.surface] ?? [`hit.${target.surface}` as SoundName, 0];
    sounds.play(name, { at, gain: turned ? gain - 8 : gain, pitch }); // who turns a blow aside has a sound for it, in foes.ts
    if (crit) sounds.play('hit.crit', { at, gain });
    if (fatal && !prop && !SPARED.has(target.kind)) sounds.play(BREAKS[target.surface], { at, gain, delay: 0.03 });
    if ((fatal && !prop) || power > 1.4) sounds.play('hit.heavy', { at, gain: gain + Math.min(3, (power - 1.4) * 3) });
  }

  update(dt: number, map: MapDef) {
    const { hero } = this, { x, z } = hero.pos;
    this.clock += dt;
    sounds.ear.x = x; sounds.ear.z = z;

    // the rush of air belongs to the moving edge, so it follows the blade and not the button, at any attack speed
    const cutting = hero.swing > 0.02;
    if (cutting && !this.cutting && hero.doing && SWINGS[hero.doing]) sounds.play(SWINGS[hero.doing], { pitch: PITCH[hero.doing] ?? 0 });
    this.cutting = cutting;

    if (this.rolled >= 0 && (this.rolled += dt) >= LANDING) { this.rolled = -1; sounds.play('land'); this.step(map, 3); }

    // the left foot lands as the stride passes 0, the right as it passes a half
    const now = hero.stride, speed = Math.hypot(hero.vel.x, hero.vel.z);
    if (Math.floor(now * 2) !== Math.floor(this.stride * 2) && speed > 0.6) this.step(map, speed > 3 ? 0 : -5);
    this.stride = now;

    // slow recovery and small sips from hits stay silent
    const hp = hero.health.current;
    if (hp - this.health > hero.health.max * 0.08 && this.health > 0) sounds.play('heal');
    this.health = hp;
  }

  private step(map: MapDef, gain: number) {
    const { x, z } = this.hero.pos, { open = 'grass', path = 'stone', pad = 'metal' } = map.footing ?? {};
    const ground = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]) < 2.7 ? pad : pathDist(x, z) < 0 ? path : open;
    sounds.play(`step.${ground}`, { gain });
  }
}
