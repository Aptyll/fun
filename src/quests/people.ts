import { folkOf } from '../villagers/hearthwick';
import type { Errand, Here } from './quests';

/** Everybody who lives in Hearthwick goes about their day. Quests and shops take whom they need with `folkOf(world).people`, and only talk to them. */
export function peopleLive({ world, hero, talk }: Here): Errand {
  const all = folkOf(world), folk = Object.values(all.people);
  world.solid.add(all.root);
  if (talk.memory.has('linden.told') || talk.memory.has('linden.kept')) all.letLindenIn(true);
  return {
    get folk() { return folk.filter((who) => who.visible); },
    show: (on) => all.show(on),
    update(dt) {
      for (const who of folk) who.speaking = talk.with === who;
      all.update(dt, hero.pos);
    },
    dispose() { all.dispose(); },
  };
}
