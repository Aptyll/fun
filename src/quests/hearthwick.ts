import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { PLACE as YARD } from '../boss/tuning';
import { BARNABY } from '../folk/barnaby';
import { Folk } from '../folk/folk';
import { floorAt } from '../game/ground';
import { U } from '../render/material';
import { TELEPORTER } from '../world/layout';
import { lampHead } from '../world/dress';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import { found } from '../props/found';
import { barnaby as barnabySays, CALLS, LAMP, CORIN, LINDEN, nell as nellSays, NELL_AFTER, PASSING, SEEN } from '../story/firsthour';
import type { Quest } from '../talk/conversation';
import { folkOf } from '../villagers/hearthwick';
import type { Villager } from '../villagers/villager';
import { giveGains } from './gains';
import { somebodyInTheDark } from './knocking';
import type { QuestLog } from './log';
import type { Speaker } from '../ui/talk';
import type { Errand, Here } from './quests';
import { waitAtTheGate } from './waiting';
import { lightVillage, villageLit } from './villages';

/** The first village: its people are lost in the mist until its one great lamp burns again. The road to it is the Amber Cliffs. */
export const HEARTHWICK = 'hearthwick';
/** Whether the people who left things behind on a map are home again. On the Amber Cliffs those are Hearthwick's, whatever the old road quest says. */
export const peopleHome = (log: QuestLog, map: string) => (map === 'autumn' ? log.reached(`village:${HEARTHWICK}`, 1) : log.restored(map));
/** `Asked`: the hero has promised to light the lamp. `Onward`: Nell has told of her husband, which is the reason to travel on. */
export enum Tale { New, Asked, Onward }
/** Noted in `found`: the hero has come within sight of the gate, and has heard from Nell what the lamp is missing. */
export const AT_GATE = 1, HEARD = 2;
/** The Gatewarden kept the wick of the lamp. Freed, it gave it to the hero, also to one who never heard of the lamp. */
export const hasWick = () => found.has('boss/gatewarden');

const SOUP = 5; // seconds between what the hero tells Nell about Linden and his coming in
const MOMENT = 4; // seconds that belong to the people who came home, before a reward or a task asks for attention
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
  const wait = waitAtTheGate(here, () => hunted(fight, hero));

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
      wait.update(dt);
      barnaby.hail = news();
      barnaby.speaking = talk.with === barnaby;
      barnaby.update(dt, t, hero.pos);
      const goal = talk.with || wait.sits || hunted(fight, hero) ? null : hasWick() ? YARD.gate : past() ? YARD.arena : (alone += dt) > LOST ? barnaby.pos : null; // before that, the lamp and what lies on the lane lead to him, and the light only helps whoever stays away long
      sparks.lead(hero.pos, goal && way.set(goal.x, 0, goal.z), dt, t);
    },
    dispose() { barnaby.dispose(); glow.setRGB(0, 0, 0); world.rest = 0; },
  };
}

/** The dark village: Nell explains, the hero gives the great lamp its wick and its flame, and the people come home. */
export function theGreatLamp(here: Here): Errand {
  const { world, hero, log, sparks, talk } = here, { memory } = talk;
  const village = world.village!, stands = village.def.stands ?? {}, p = log.of(HEARTHWICK), glass = village.lamp, foot = new THREE.Vector3(glass.x, floorAt(glass.x, glass.z), glass.z);
  const { way } = world.map, north = way ? new THREE.Vector3(way.x, 0, way.z) : null; // `leaves`: she has just told of Oswin, and the light shows the way to him
  const lit = () => villageLit(HEARTHWICK), to = (s: Tale) => { if (p.step < s) { p.step = s; log.save(); } };
  const { nell, posy, corin, linden } = folkOf(world).people, folk: Folk[] = []; // the village's people live in people.ts, and the quest only talks to them
  /** Those who come home with the light and have something to say, from the moment they are there. */
  let away: [who: Villager, says: () => ReturnType<Speaker['begin']>][] = [[posy, inTurn(PASSING.posy)], [corin, () => CORIN], [linden, () => LINDEN]];
  let gone = false, leaves = false, answer = 0, home = lit(), seen = 0; // `home`: everyone has arrived, and the player had a moment with them (`seen`, in seconds). `answer`: seconds left of Nell's words about the wick
  /** What Linden did is between him, the hero and Nell. It is no task: no guide points to it, and nothing is gained by it. */
  const answered = () => memory.has('linden.told') || memory.has('linden.kept'), asks = () => memory.has('nell.oswin') && memory.has('linden.why') && !answered();
  let waits = !answered(), soup = 0; // Linden, outside
  if (home) {
    village.settle();
    if (answered()) memory.add('linden.later'); // he has sat at that table for a while now
    if (stands.barnaby) {
      const barnaby = new Folk(BARNABY, ...stands.barnaby);
      barnaby.flame = 1;
      folk.push(barnaby);
      talk.add({ who: barnaby, news: () => false, begin: () => { if (!answered() || memory.has('barnaby.linden')) return { lines: PASSING.barnaby.home }; memory.add('barnaby.linden'); return { lines: memory.has('linden.told') ? PASSING.barnaby.told : PASSING.barnaby.kept }; } });
    }
  } else {
    village.on('lit', () => { if (gone) return; giveGains(hero.stats, log); hero.health.heal(hero.health.max); });
  }
  for (const f of folk) world.solid.add(f.root);

  const story = nellSays(hasWick), dark = somebodyInTheDark(here);
  const news = () => (lit() ? home && (!memory.has('nell.oswin') || asks()) : !memory.has('nell.met') || (hasWick() && !yours));
  let yours = false; // she has seen the wick and left the lighting to the hero, so from now on the button beside her lights the lamp
  talk.task(lampTask(log));
  const besideNell = () => { if (yours) return false; const d = Math.hypot(nell.pos.x - hero.pos.x, nell.pos.z - hero.pos.z); return d < 2.6 && d < Math.hypot(foot.x - hero.pos.x, foot.z - hero.pos.z); }; // she kneads within reach of the lamp, and whoever walks up to her wants to talk
  const beside = foot.clone().add({ x: -3.5, y: 0, z: 1.3 }); // words about the lamp hang by its steps, so that it stands free
  talk.offer({
    at: foot, sign: beside, height: 0, reach: village.def.near,
    label: () => (lit() || answer > 0 || besideNell() ? '' : hasWick() ? 'Light the great lamp' : 'It has no wick'),
    run() {
      if (!hasWick()) { answer = 4.5; talk.call(nell, CALLS.notYet, answer); return; } // the lamp itself says what is missing, also to a hero who walked past her
      sounds.play('heal', { at: foot, pitch: -7 });
      here.wake();
      lightVillage(HEARTHWICK); // saved here, before anything is seen of it, so closing the game halfway loses nothing
    },
  });
  talk.add({
    who: nell, news,
    begin: () => { yours = hasWick(); return !lit() ? story : home ? NELL_AFTER : { lines: [SEEN] }; },
  });

  return {
    folk,
    get quiet() { return dark.quiet || (lit() && !home); },
    update(dt, t) {
      answer -= dt;
      if (!home && village.awake && !village.led && corin.visible && (seen += dt) > MOMENT) { home = true; talk.call({ pos: beside, def: { name: '', height: 0 } }, 'Your health grows by 20.', 6); } // people first, thanks after, and never over a scene
      dark.update(dt);
      if (!p.found.includes(HEARD) && memory.has('nell.met')) { p.found.push(HEARD); log.save(); }
      if (home && memory.has('nell.oswin') && p.step < Tale.Onward) { to(Tale.Onward); leaves = true; }
      nell.hail = news();
      for (const f of folk) { f.speaking = talk.with === f; f.update(dt, t, hero.pos); }
      away = away.filter(([who, says]) => { if (!home || !who.visible) return true; talk.add({ who, news: () => false, begin: says }); return false; });
      if (waits && answered() && !talk.with && (soup += dt) > SOUP) { waits = false; folkOf(world).letLindenIn(); }
      const goal = talk.with ? null : lit() ? (!home ? null : !memory.has('nell.oswin') ? nell.pos : leaves ? north : null) : hasWick() ? foot : memory.has('nell.met') || dark.quiet ? null : nell.pos;
      if (!goal && !talk.with) sparks.target.set(0, 0, 0); // nothing left to mark on a map
      sparks.lead(hero.pos, goal, dt, t);
    },
    dispose() { gone = true; dark.dispose(); for (const f of folk) f.dispose(); },
  };
}
