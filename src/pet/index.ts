import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { Loot } from '../loot/loot';
import type { Pipeline } from '../render/pipeline';
import { PetScreen } from '../ui/petscreen';
import type { CombatFx } from '../world/combatfx';
import { Glim } from './glim';
import { Larder } from './larder';
import { treatOf } from './plan';
import { Treats } from './treats';

interface Parts {
  pipe: Pipeline; scene: THREE.Scene; /** The layer for light. */ glow: THREE.Scene; hero: Hero; fight: Combat; combat: CombatFx; loot: Loot;
  /** False for practice, so real progress stays as it is. */ keep: boolean;
  /** Hearthwick's lamp burns, so somebody may come out of the grass. */ lit: () => boolean;
  say(line: string): void; hint(html: string): void;
}
/** How often a beaten foe leaves a treat: an ordinary one, and one with a power of its own. */
const LEFT = { foe: 0.09, elite: 0.5 };
const ALONE = 45; // seconds after the lamp was lit, or 12 m from there, before the owlet shows itself
/** Metres from the hero within which it fetches things, and seconds they lie there first: whoever walks to them is quicker. */
const FETCH = { far: 13, wait: 2.2 };

/** The lantern owlet and everything it needs: treats, what it ate, the feeding screen. docs/PET.md */
export function setupPet({ pipe, scene, glow, hero, fight, combat, loot, keep, lit, say, hint }: Parts) {
  const larder = new Larder(keep), treats = new Treats(pipe, (t) => { larder.gain(t); if (larder.fed < 3 && !told) { told = true; hint('<button-hint for="pet"></button-hint> to feed your owlet'); } });
  let told = false, here = '', shown = true, since: { t: number; at: THREE.Vector3 } | null = null, out = false;
  const glim = new Glim(larder.look, hero, treats, (at, c, power, floor) => combat.burst(at, c, power, floor));
  const screen = new PetScreen(larder, (t) => { if (larder.feed(t)) glim.eat(t, larder.look); });
  scene.add(treats.group, glim.figure.root);
  glow.add(treats.shine.mesh);
  glim.figure.root.visible = false;
  const friends = () => {
    larder.meet();
    say('Something small has been following you.');
    larder.gain('apple', 2); // from one of the baskets the pickers left by the road
    told = true; hint('<button-hint for="pet"></button-hint> to feed it');
  };
  glim.onFriend = friends;
  fight.on('death', ({ target }) => {
    const t = target as typeof target & { power?: object | null; elite?: boolean; noLoot?: boolean };
    if (!larder.met || t.side !== 'enemy' || t.noLoot) return;
    if (Math.random() < (t.power || t.elite ? LEFT.elite : LEFT.foe)) treats.drop(treatOf(here), t.pos);
  });
  const come = (shy: boolean) => { out = true; sounds.need('glim'); /* only now, so nobody waits for it at the start */ glim.appear(shy); };

  return {
    larder, treats, glim, screen,
    /** Another map: whoever is a friend comes along. */
    enter(map: string) { here = map; since = null; out = false; if (larder.met) come(false); },
    leave() { treats.leave(); glim.rest(); if (screen.open) screen.toggle(false); },
    /** A chest opened. It holds one treat besides everything else, once for each chest and walk. */
    chest(id: string, at: THREE.Vector3) { if (larder.met && larder.once(id)) treats.drop(treatOf(here), at); },
    /** Practice and scenes send it away for a while. */
    show(on: boolean) { shown = on; if (!on) glim.hide(); },
    /** `dt` runs on while the screen is open; the fight does not. */
    update(dt: number, t: number, calm: boolean, night: number) {
      if (!larder.met && !out && lit()) { // a quiet while after the lamp, on the way out
        since ??= { t: 0, at: hero.pos.clone() };
        since.t += dt;
        if (calm && since.t > 6 && (since.t > ALONE || since.at.distanceTo(hero.pos) > 12)) come(true);
      }
      const on = out && shown;
      glim.figure.root.visible = treats.group.visible = on;
      if (on) {
        treats.update(dt, t, hero.pos, hero.down);
        glim.update(dt, t, { calm, table: screen.open, night }, () => (glim.mood === 'shy' ? null : treats.nearest(glim.pos, hero.pos, FETCH.far) ?? loot.stray(glim.pos, FETCH.wait, FETCH.far)));
      }
      treats.shine.update();
    },
  };
}
export type Pet = ReturnType<typeof setupPet>;
