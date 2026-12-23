import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { PLACE as YARD } from '../boss/tuning';
import { BARNABY } from '../folk/barnaby';
import { Folk } from '../folk/folk';
import { floorAt } from '../game/ground';
import { ROUTE } from '../maps';
import { U } from '../render/material';
import { TELEPORTER } from '../world/layout';
import { lampHead } from '../world/dress';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import { found } from '../props/found';
import { barnaby as barnabySays, CALLS, LAMP, CORIN, LINDEN, nell as nellSays, NELL_AFTER, PASSING, SEEN } from '../story/firsthour';
import type { Quest } from '../talk/conversation';
import { PEOPLE } from '../villagers/people';
import { Villager } from '../villagers/villager';
import { giveGains } from './gains';
import type { QuestLog } from './log';
import type { Errand, Here } from './quests';
import { lightVillage, villageLit } from './villages';

/** The first village: its people are lost in the mist until its one great lamp burns again. The road to it is the Amber Cliffs. */
export const HEARTHWICK = 'hearthwick';
/** Whether the road leads to the village yet. Until it does, the Amber Cliffs keep their first quest, "Light the road". */
export const hasHearthwick = () => ROUTE.some((m) => m.id === HEARTHWICK);
/** Whether the people who left things behind on a map are home again. On the Amber Cliffs those are Hearthwick's, whatever the old road quest says. */
export const peopleHome = (log: QuestLog, map: string) => (map === 'autumn' && hasHearthwick() ? log.reached(`village:${HEARTHWICK}`, 1) : log.restored(map));
/** `Asked`: the hero has promised to light the lamp. `Onward`: Nell has told of her husband, which is the reason to travel on. */
export enum Tale { New, Asked, Onward }
/** Noted in `found`: the hero has come within sight of the gate, and has heard from Nell what the lamp is missing. */
export const AT_GATE = 1, HEARD = 2;
/** The Gatewarden kept the wick of the lamp. Freed, it gave it to the hero, also to one who never heard of the lamp. */
export const hasWick = () => found.has('boss/gatewarden');

const LOST = 40; // seconds without meeting Barnaby after which the guiding light shows the way to him
const HAIL = 11, SIGHT = 24; // metres at which Barnaby calls out, and from which the gate can be seen

/** The task as a talk offers it. The deed itself counts, whether or not anyone was promised it. */
const lampTask = (log: QuestLog): Quest => {
  const p = log.of(HEARTHWICK);
  return { ...LAMP, reward: '20 health', get taken() { return p.step >= Tale.Asked; }, get done() { return villageLit(HEARTHWICK); }, accept() { if (p.step < Tale.Asked) { p.step = Tale.Asked; log.save(); } }, finish() {} };
};
/** Someone who wants the hero to come nearer calls out once, and never while an enemy is about. */
const caller = ({ hero, fight, talk }: Here, who: Folk | Villager, line: string, silent: () => boolean) => {
  let called = false;
  return () => {
    if (called || !who.here || talk.with || Math.hypot(hero.pos.x - who.pos.x, hero.pos.z - who.pos.z) > HAIL || hunted(fight, hero)) return;
    called = true;
    if (!silent()) talk.call(who, line, 6);
  };
};
const hunted = (fight: Combat, hero: Hero) => fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep); // hidden ones do not count, or the light would give them away
/** Says one of `lines` each time, in turn. */
const inTurn = (lines: string[]) => { let i = 0; return () => ({ lines: [lines[i++ % lines.length]] }); };

/** The road home: Barnaby tells of Hearthwick, and the light leads to the Gatewarden and through its gate. */
export function theRoadHome(here: Here): Errand {
  const { world, hero, fight, log, sparks, talk } = here;
  const p = log.of(HEARTHWICK), lit = villageLit(HEARTHWICK);
  // road lamps are scenery: they burn when the village at the end of their road does. Those an earlier version of the game let the hero light stay lit
  const lamps = world.map.lamps.length, own = world.lit.length - 1, before = log.peek('road'), all = lit || before.found.length >= lamps;
  world.lit.forEach((l, i) => { if (i === own) return; const on = all || before.found.includes(i); l.value = on ? 1.6 : 1; world.flame[i].value = on ? 1 : 0.06; });
  if (lit) return { folk: [], update() {}, dispose() {} }; // he has gone home, to the square

  const barnaby = new Folk(BARNABY, -4.4, -2.2, 0.6), way = new THREE.Vector3();
  if (before.step >= 2) barnaby.flame = 1;
  const { memory } = talk, story = barnabySays(hasWick), hail = caller(here, barnaby, CALLS.barnaby, () => memory.has('barnaby.met'));

  const news = () => !memory.has('barnaby.met') || (hasWick() && !lit);
  const road = inTurn(PASSING.barnaby.road), open = inTurn(PASSING.barnaby.open);
  talk.task(lampTask(log));
  talk.add({
    who: barnaby, news,
    begin: () => (p.step === Tale.New ? story : hasWick() ? open() : road()),
  });
  world.solid.add(barnaby.root);

  const past = () => memory.has('barnaby.met') || (hero.pos.x < barnaby.pos.x && Math.hypot(hero.pos.x - barnaby.pos.x, hero.pos.z - barnaby.pos.z) > 1.5 * HAIL); // met, or walked past him on the way west
  // the last burning lamp is what a lost hero walks towards, so it outshines the teleporter until they have met Barnaby beside it
  const [lx, , lz] = lampHead(world.map.lanterns!.at(-1)!).toArray(), glow = U.uFlameCol.value;
  let warm = 1, alone = 0;
  return {
    folk: [barnaby],
    get quiet() { return !past(); }, // nothing on screen explains the road before he does
    update(dt, t) {
      hail();
      const near = Math.hypot(hero.pos.x - TELEPORTER[0], hero.pos.z - TELEPORTER[1]) < 6, leads = !memory.has('barnaby.met');
      world.rest = leads && !near ? 1 : 0;
      if (warm > 0.01 || leads) {
        warm += ((leads ? 1 : 0) - warm) * (1 - Math.exp(-1.5 * dt));
        U.uFlame.value.set(lx, hero.pos.y + 2, lz, 0.05);
        world.lit[own].value = 1 + 1.5 * warm;
        glow.setRGB(1, 0.42, 0.13).multiplyScalar(warm > 0.01 ? 4.5 * warm * (0.94 + 0.06 * Math.sin(t * 7)) : 0);
      }
      if (!p.found.includes(AT_GATE) && Math.hypot(hero.pos.x - YARD.arena.x, hero.pos.z - YARD.arena.z) < SIGHT) { p.found.push(AT_GATE); log.save(); }
      barnaby.hail = news();
      barnaby.speaking = talk.with === barnaby;
      barnaby.update(dt, t, hero.pos);
      const goal = talk.with || hunted(fight, hero) ? null : hasWick() ? YARD.gate : past() ? YARD.arena : (alone += dt) > LOST ? barnaby.pos : null; // before that, the lamp and what lies on the lane lead to him, and the light only helps whoever stays away long
      sparks.lead(hero.pos, goal && way.set(goal.x, 0, goal.z), dt, t);
    },
    dispose() { barnaby.dispose(); glow.setRGB(0, 0, 0); world.rest = 0; },
  };
}

/** The dark village: Nell explains, the hero gives the great lamp its wick and its flame, and the people come home. */
export function theGreatLamp(here: Here): Errand {
  const { world, hero, log, sparks, talk } = here, { memory } = talk;
  const village = world.village!, stands = village.def.stands ?? {}, p = log.of(HEARTHWICK), glass = village.lamp, foot = new THREE.Vector3(glass.x, floorAt(glass.x, glass.z), glass.z), chest = new THREE.Vector3();
  const lit = () => villageLit(HEARTHWICK), to = (s: Tale) => { if (p.step < s) { p.step = s; log.save(); } };
  const nell = new Villager(PEOPLE.nell, ...(stands.nell ?? [glass.x + 3, glass.z + 1.5, -2])), folk: (Folk | Villager)[] = [nell];
  nell.mood(lit() ? 'glad' : 'worried');
  void nell.arrive();
  /** Those who come home with the light and have something to say. `walk`: the first time, along the way they were lost on. */
  const homecomers = (walk: boolean) => {
    for (const [id, from, run, says] of [['posy', [0.6, 25], true, inTurn(PASSING.posy)], ['corin', [8.4, -24], false, () => CORIN], ['linden', null, false, () => LINDEN]] as const) {
      const at = stands[id];
      if (!at) continue;
      const who = new Villager(PEOPLE[id], ...at);
      if (walk && from) who.place(from[0], from[1]).walkTo(at[0], at[1], { run, heading: at[2] });
      who.mood(id === 'posy' ? 'glad' : 'plain');
      void who.arrive();
      world.solid.add(who.root);
      folk.push(who);
      talk.add({ who, news: () => false, begin: says });
    }
  };
  let gone = false, flare = false, answer = 0, home = lit(); // `home`: everyone has arrived. `answer`: seconds left of Nell's words about the wick
  if (home) {
    village.settle();
    homecomers(false);
    if (stands.barnaby) {
      const barnaby = new Folk(BARNABY, ...stands.barnaby);
      barnaby.flame = 1;
      folk.push(barnaby);
      talk.add({ who: barnaby, news: () => false, begin: () => ({ lines: PASSING.barnaby.home }) });
    }
  } else {
    village.on('lit', () => { if (gone) return; flare = true; giveGains(hero.stats, log); hero.health.heal(hero.health.max); });
    village.on('awake', () => { if (gone) return; home = true; nell.mood('glad'); nell.gesture('heart'); homecomers(true); talk.call({ pos: foot, def: { name: 'Their light stays with you', height: 2.3 } }, 'Your health grows by 20.', 6); });
  }
  for (const f of folk) world.solid.add(f.root);

  const story = nellSays(hasWick), hail = caller(here, nell, CALLS.nell, () => lit() || memory.has('nell.met'));
  const news = () => (lit() ? home && !memory.has('nell.oswin') : !memory.has('nell.met') || hasWick());
  talk.task(lampTask(log));
  talk.offer({
    at: foot, height: 2.3, reach: village.def.near,
    label: () => (lit() || answer > 0 ? '' : hasWick() ? 'Light the great lamp' : 'It has no wick'),
    run() {
      if (!hasWick()) { answer = 4.5; talk.call(nell, CALLS.notYet, answer); return; } // the lamp itself says what is missing, also to a hero who walked past her
      sounds.play('heal', { at: foot, pitch: -7 });
      lightVillage(HEARTHWICK); // saved here, before anything is seen of it, so closing the game halfway loses nothing
      village.relight();
    },
  });
  talk.add({
    who: nell, news,
    begin: () => (!lit() ? story : home ? NELL_AFTER : { lines: [SEEN] }),
  });

  return {
    folk,
    get quiet() { return lit() && !home; },
    update(dt, t) {
      answer -= dt;
      hail();
      if (!p.found.includes(HEARD) && memory.has('nell.met')) { p.found.push(HEARD); log.save(); }
      if (home && memory.has('nell.oswin')) to(Tale.Onward);
      if (lit() && !village.lit) sparks.pour(chest.copy(hero.pos).setY(hero.pos.y + 1.1), glass, dt, t, 90); // until it catches
      if (flare) { flare = false; sparks.burst(glass, t, 40, 2.4); }
      nell.hail = news();
      for (const f of folk) { f.speaking = talk.with === f; if (f instanceof Villager) f.update(dt, hero.pos); else f.update(dt, t, hero.pos); }
      const goal = talk.with ? null : lit() ? (home && !memory.has('nell.oswin') ? nell.pos : null) : hasWick() ? foot : memory.has('nell.met') ? null : nell.pos;
      sparks.lead(hero.pos, goal, dt, t);
    },
    dispose() { gone = true; for (const f of folk) f.dispose(); },
  };
}
