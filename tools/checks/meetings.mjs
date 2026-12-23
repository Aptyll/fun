// What happens when two of the Emberblade's abilities meet: each needs both of them, in the right place and in time.
import { rule } from './touches.mjs';

export default {
  'comet: a leap along the burning path of a wave lands on fire': rule(({ hero, dummy, choose, run, count }) => {
    const f = dummy(0, 7, Infinity); choose({});
    const leap = (first, aim, wait) => { hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0); if (first) { hero.act('wave', 0); run(wait); } hero.act('leap', aim, 5); run(1.3); return count('comet'); };
    if (leap(false, 0)) return 'A leap alone did it';
    if (leap(true, 0, 1.7)) return 'It still burned long after the wave';
    if (leap(true, Math.PI / 2, 0.45)) return 'A leap to the side did it';
    if (!leap(true, 0, 0.45)) return 'The leap did not catch fire';
    if (count('comet', f) !== 1) return `It struck ${count('comet', f)} times`;
  }),
  'open flame: a spin straight out of the guard throws its fire wide': rule(({ hero, dummy, choose, run, count }) => {
    const f = dummy(4.4, 0, Infinity); choose({});
    hero.act('whirl'); run(5);
    if (count('openflame')) return 'A spin alone did it';
    hero.act('guard'); run(0.5); hero.act('whirl'); run(1.4);
    if (count('openflame', f) !== 1) return `It struck ${count('openflame', f)} times`;
    run(9); hero.act('guard'); run(2.5); hero.act('whirl'); run(1.4);
    if (count('openflame', f) !== 1) return 'It worked long after the guard';
  }),
  'scattered star: a spin where a star fell throws its embers, once': rule(({ hero, dummy, choose, run, count }) => {
    const f = dummy(0, 6, Infinity); choose({});
    hero.act('star', 0, 2); run(1.7); hero.act('whirl'); run(1.2);
    if (count('scattered', f) !== 1) return `It struck ${count('scattered', f)} times`;
    hero.renew('whirl'); hero.energy.fill(); hero.act('whirl'); run(1.2);
    if (count('scattered', f) !== 1) return 'One star was used twice';
  }),
  'each is named the first time only': rule(({ hero, choose, run }) => {
    choose({});
    const { first } = hero.meetings, told = [], had = new Set(hero.meetings.found);
    hero.meetings.found.clear(); hero.meetings.first = (m) => told.push(m.name);
    for (let i = 0; i < 2; i++) { hero.renew('guard'); hero.renew('whirl'); hero.energy.fill(); hero.act('guard'); run(0.5); hero.act('whirl'); run(1.4); }
    hero.meetings.first = first; had.forEach((id) => hero.meetings.found.add(id));
    if (told.join() !== 'Open Flame') return `It said: ${told.join() || 'nothing'}`;
  }),
};
