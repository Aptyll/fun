import * as THREE from 'three';
import { BARNABY, LINES } from '../folk/barnaby';
import { Folk } from '../folk/folk';
import { lampHead } from '../world/dress';
import type { Errand, Here } from './quests';

export const ID = 'road'; // name in the save
enum Step { Unasked, Lighting, Done }
const NEAR = 2.3, WARM = 1.1; // metres from a lamp, and seconds it takes to catch
/** The ground around unlit lamps stays warm, because those pools are half of how the road looks. The lamp itself shows only an ember, so it is plain which ones are left. */
const EMBER = 1, BURN = 1.6, COALS = 0.06;
const CROWDED = 7; // no lamp catches while an enemy stands this close

/** Light the road: Barnaby asks the hero to share their fire with the four dead lamps of the Amber Cliffs. */
export function lightTheRoad({ world, hero, fight, log, sparks, talk }: Here): Errand {
  const p = log.of(ID), map = world.map, heads = map.lamps.map((l) => lampHead(l, map.lampReach));
  const barnaby = new Folk(BARNABY, -4.4, -2.2, 0.6);
  const left = () => heads.length - p.found.length;
  const warm: number[] = heads.map((_, i) => (p.found.includes(i) ? 1 : 0)), smoulder = (v: number) => EMBER + (BURN - EMBER) * v, chest = new THREE.Vector3(), way = new THREE.Vector3(), glass = new THREE.Vector3();
  let rest = left() ? EMBER : BURN; // the smaller lanterns off the road, which wake together once all four lamps burn
  let sharing = 0; // counts up while the lantern on his shell takes the flame
  const danger = () => fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep); // hidden ones do not count, or the light would give them away
  const reward = () => hero.stats.set('quest:road', { add: { health: 20 } });

  /** From coals to a full flame. */
  const kindle = (i: number, v: number) => { world.flame[i].value = COALS + (1 - COALS) * v; };
  const own = world.lit.length - 1; // the last lantern is the hero's own: it never waits
  world.lit.forEach((l, i) => { if (i === own) return; l.value = i < heads.length ? smoulder(warm[i]) : rest; kindle(i, i < heads.length ? warm[i] : +!left()); });
  if (p.step === Step.Done) { barnaby.flame = 1; reward(); }

  const step = (s: Step) => { p.step = s; log.save(); };
  talk.add({
    who: barnaby,
    news: () => p.step === Step.Unasked || (p.step === Step.Lighting && !left()),
    begin() {
      if (p.step === Step.Unasked && !left()) return { lines: [...LINES.ask.slice(0, 2), ...LINES.done], then: () => { step(Step.Lighting); sharing ||= 1e-3; } }; // all lit before anyone asked
      if (p.step === Step.Unasked) return { lines: left() === heads.length ? [...LINES.ask, ...LINES.first] : LINES.ask, then: () => step(Step.Lighting) };
      if (p.step === Step.Done) return { lines: LINES.after };
      if (left()) return { lines: left() === heads.length ? LINES.first : left() === 1 ? LINES.last : LINES.going };
      return { lines: LINES.done, then: () => { sharing ||= 1e-3; } };
    },
  });
  world.solid.add(barnaby.root);

  return {
    update(dt, t) {
      chest.copy(hero.pos).setY(hero.pos.y + 1.1);
      if (!hero.down) heads.forEach((h, i) => {
        if (p.found.includes(i)) return;
        // lamps also answer a hero who has not talked to Barnaby yet: finding things out alone is fine
        const [x, z] = map.lamps[i], close = Math.min(Math.hypot(hero.pos.x - x, hero.pos.z - z), Math.hypot(hero.pos.x - h.x, hero.pos.z - h.z)) < NEAR;
        const crowded = close && fight.within('enemy', h, CROWDED).length > 0;
        warm[i] = THREE.MathUtils.clamp(warm[i] + (close && !crowded ? dt / WARM : -dt * 1.5), 0, 1);
        if (close) sparks.pour(chest, h, dt, t, crowded ? 7 : 55);
        world.lit[i].value = crowded ? EMBER * (0.75 + 0.35 * Math.max(0, Math.sin(t * 17) * Math.sin(t * 5))) : smoulder(0.35 * warm[i] ** 2); // sputters, but will not catch
        kindle(i, crowded ? 0 : 0.5 * warm[i] ** 2);
        if (warm[i] < 1) return;
        p.found.push(i);
        log.save();
        sparks.burst(h, t);
        kindle(i, 1);
        world.lit[i].value = 2.6; // flares up, then settles
      });
      for (const i of p.found) world.lit[i].value += (BURN - world.lit[i].value) * (1 - Math.exp(-2.5 * dt));

      rest += ((left() ? EMBER : BURN) - rest) * (1 - Math.exp(-0.9 * dt));
      for (let i = heads.length; i < own; i++) { world.lit[i].value = rest; kindle(i, (rest - EMBER) / (BURN - EMBER)); }

      if (sharing > 0 && p.step !== Step.Done) {
        sharing += dt;
        barnaby.lanternAt(glass);
        sparks.pour(chest, glass, dt, t);
        barnaby.flame = 0.35 * Math.min(1, sharing / WARM) ** 2;
        if (sharing > WARM) {
          sparks.burst(glass, t);
          barnaby.flame = 2.4;
          reward();
          hero.health.heal(hero.health.max);
          step(Step.Done);
          talk.say(barnaby, LINES.thanks, 'Your health grows by 20');
        }
      }
      if (p.step === Step.Done) barnaby.flame += (1 - barnaby.flame) * (1 - Math.exp(-2.5 * dt));

      barnaby.hail = p.step === Step.Unasked || (p.step === Step.Lighting && !left());
      barnaby.speaking = talk.with === barnaby;
      barnaby.update(dt, t, hero.pos);

      // the way on: the next dark lamp down the road, then back to Barnaby
      const dark = heads.findIndex((_, i) => !p.found.includes(i));
      const target = p.step !== Step.Lighting || sharing || talk.with || danger() ? null : dark < 0 ? way.copy(barnaby.pos) : way.set(map.lamps[dark][0], 0, map.lamps[dark][1]);
      sparks.lead(hero.pos, target, dt, t);
    },
    folk: [barnaby],
    dispose() { barnaby.dispose(); },
  };
}
