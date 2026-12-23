import * as THREE from 'three';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import type { Pipeline } from '../render/pipeline';
import { GearScreen } from '../ui/gearscreen';
import type { Assets } from '../world/assets';
import type { CombatFx } from '../world/combatfx';
import { Gear } from './gear';
import { LegendFx } from '../world/legendfx';
import { Legends } from './legends';
import { Look } from './look';
import { Loot } from './loot';
import { Powers } from './powers';

interface Parts { A: Assets; pipe: Pipeline; scene: THREE.Scene; /** The layer for light, drawn after the mist. */ glow: THREE.Scene; camera: THREE.Camera; fight: Combat; combat: CombatFx; hero: Hero; input: Input; /** False for practice, so it never touches real progress. */ keep: boolean }

/** Everything about gear, put together: drops, the gear screen, powers, and how the hero looks. */
export function setupLoot({ A, pipe, scene, glow, camera, fight, combat, hero, input, keep }: Parts) {
  const gear = new Gear(hero.stats, keep), look = new Look(A, hero.outfit), lamp = look.companion();
  const hint = document.querySelector<HTMLElement>('#hint');
  const loot = new Loot(fight, combat, hero, gear, look, (text) => { if (hint) { hint.textContent = text; hint.style.opacity = ''; } });
  const art = new LegendFx(pipe), legends = new Legends(fight, combat, hero, gear, art);
  const powers = new Powers(fight, combat, hero, gear, lamp), screen = new GearScreen(gear, hero.stats, look);
  const dress = () => look.wear(gear.worn);
  gear.watch(dress);
  dress();
  hero.health.heal(hero.health.max);
  scene.add(loot.group, lamp);
  glow.add(art.mesh);
  input.on('inventory', () => screen.toggle());
  screen.onOpen = () => { if (hint) hint.style.opacity = '0'; };
  return {
    gear, look, loot, powers, legends, screen,
    /** `dt` is game time and is 0 while the screen is open. */
    update(dt: number, t: number) { powers.update(dt, t); legends.update(dt); loot.update(dt, t, camera); },
    /** Before the map changes. */
    leave() { powers.clear(); legends.clear(); loot.pack(); },
  };
}
