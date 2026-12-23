import { Folk, type FolkLook } from '../folk/folk';
import type { Errand, Here } from './quests';

/** What someone says while nobody needs anything from the hero: `hello` once, then `chat` in turn, one each time. */
export interface SmallTalk { hello: string[]; chat: string[] }

/** Someone to meet, with no quest. They wave until the hero has said hello, which is remembered. */
export const meet = (look: FolkLook, says: SmallTalk, [x, z, turn]: [number, number, number]) => ({ world, hero, log, talk }: Here): Errand => {
  const who = new Folk(look, x, z, turn), p = log.of(`met:${look.model}`); // step: how many talks so far
  const heard = () => { p.step = p.step ? (p.step % says.chat.length) + 1 : 1; log.save(); };
  talk.add({
    who,
    news: () => !p.step,
    begin: () => ({ lines: p.step ? [says.chat[p.step - 1]] : says.hello, then: heard }),
  });
  world.solid.add(who.root);
  return {
    folk: [who],
    update(dt, t) {
      who.hail = !p.step;
      who.speaking = talk.with === who;
      who.update(dt, t, hero.pos);
    },
    dispose() { who.dispose(); },
  };
};
