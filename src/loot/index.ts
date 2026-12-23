import * as THREE from 'three';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import { GearScreen } from '../ui/gearscreen';
import { loadBlades } from '../items/art';
import { loadGear, type Assets } from '../world/assets';
import type { CombatFx } from '../world/combatfx';
import { Gear } from './gear';
import { Look } from './look';
import { Loot } from './loot';
import { Powers } from './powers';

interface Parts { A: Assets; renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; fight: Combat; combat: CombatFx; hero: Hero; input: Input; /** False for practice, so it never touches real progress. */ keep: boolean }

/** Everything about gear, put together: drops, the gear screen, powers, and how the hero looks. */
export async function setupLoot({ A, renderer, scene, camera, fight, combat, hero, input, keep }: Parts) {
  const [kit, blades] = await Promise.all([loadGear(), loadBlades()]);
  const gear = new Gear(hero.stats, keep), look = new Look(A, kit, blades, renderer, hero.outfit), lamp = look.companion();
  const hint = document.querySelector<HTMLElement>('#hint');
  const loot = new Loot(fight, combat, hero, gear, look, (text) => { if (hint) { hint.textContent = text; hint.style.opacity = ''; } });
  const powers = new Powers(fight, combat, hero, gear, lamp), screen = new GearScreen(gear, hero.stats, look);
  const dress = () => look.wear(gear.worn);
  gear.watch(dress);
  dress();
  hero.health.heal(hero.health.max);
  scene.add(loot.group, lamp);
  input.on('inventory', () => screen.toggle());
  screen.onOpen = () => { if (hint) hint.style.opacity = '0'; };
  return {
    gear, look, loot, powers, screen,
    /** `dt` is game time and is 0 while the screen is open. */
    update(dt: number, t: number) { powers.update(dt, t); loot.update(dt, t, camera); },
    /** Before the map changes. */
    leave() { powers.clear(); loot.pack(); },
  };
}
