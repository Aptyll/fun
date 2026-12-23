import * as THREE from 'three';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import type { Pipeline } from '../render/pipeline';
import { Counter } from '../ui/counter';
import { GearScreen } from '../ui/gearscreen';
import type { HelpLine } from '../ui/helpline';
import type { Assets } from '../world/assets';
import type { CombatFx } from '../world/combatfx';
import { Gear } from './gear';
import { LegendFx } from '../world/legendfx';
import { Legends } from './legends';
import { MakeFx } from '../world/makefx';
import { MakePowers } from './makepowers';
import { Look } from './look';
import { Loot } from './loot';
import { Powers } from './powers';
import { SetPlay } from './setplay';

interface Parts { A: Assets; pipe: Pipeline; scene: THREE.Scene; /** The layer for light, drawn after the mist. */ glow: THREE.Scene; camera: THREE.Camera; fight: Combat; combat: CombatFx; hero: Hero; input: Input; help: HelpLine; /** False for practice, so it never touches real progress. */ keep: boolean }

/** Everything about gear, put together: drops, the gear screen, powers, and how the hero looks. */
export function setupLoot({ A, pipe, scene, glow, camera, fight, combat, hero, input, help, keep }: Parts) {
  const gear = new Gear(hero.stats, keep), look = new Look(A, hero.outfit), lamp = look.companion();
  const loot = new Loot(fight, combat, hero, gear, look, (html) => help.say(html));
  const art = new LegendFx(pipe), legends = new Legends(fight, combat, hero, gear, art), sets = new SetPlay(fight, combat, hero, gear, art);
  const light = new MakeFx(pipe), makes = new MakePowers(fight, combat, hero, gear, light);
  const powers = new Powers(fight, combat, hero, gear, lamp), screen = new GearScreen(gear, hero.stats, look), counter = new Counter(gear, hero.stats, look);
  const dress = () => { look.wear(gear.worn); hero.wield(gear.worn.blade?.kind); };
  gear.watch(dress);
  dress();
  hero.health.heal(hero.health.max);
  scene.add(loot.group, lamp);
  glow.add(art.mesh, light.mesh);
  fight.on('death', ({ target }) => { if (gear.stock && target.side === 'enemy') gear.stock.beaten++; }); // goods change with what the hero does, not with a clock
  input.on('inventory', () => screen.toggle());
  screen.onOpen = () => { help.hush(); };
  return {
    gear, look, loot, powers, legends, makes, sets, screen, counter,
    /** `dt` is game time and is 0 while the screen is open. */
    update(dt: number, t: number) { powers.update(dt, t); art.begin(); legends.update(dt); sets.update(dt); art.end(); makes.update(dt); loot.update(dt, t, camera); },
    /** Before the map changes. */
    leave() { powers.clear(); legends.clear(); sets.clear(); makes.clear(); loot.pack(); },
  };
}
