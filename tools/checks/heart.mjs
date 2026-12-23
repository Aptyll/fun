// The passives of the Heart, one by one: what each does, and that it does nothing when it was not chosen.
import { rule } from './touches.mjs';

export default {
  'rhythm: a finished chain makes one ability free': rule(({ hero, fight, dummy, choose, run, strike }) => {
    const f = dummy(1.2, 0, Infinity), cost = () => { hero.energy.current = 60; hero.act('whirl'); run(1 / 60); const paid = 60 - hero.energy.current; run(6); return paid; };
    choose({});
    strike(f, 'slam');
    if (cost() < 15) return 'It was free without the choice';
    choose({ heart: ['rhythm'] });
    strike(f, 'slam');
    if (cost() > 1) return 'The first ability was not free';
    if (cost() < 15) return 'The second one was free too';
    strike(f, 'slam'); hero.energy.current = 0;
    if (!hero.affords('whirl')) return 'Without energy the free ability could not be used';
  }),
  'close call: a dodged blow fills the energy': rule(({ hero, choose, run, hurt }) => {
    const after = () => { hero.energy.current = 10; hero.act('roll', 0); run(0.1); hurt(5); const now = hero.energy.current; run(1); return now; };
    choose({});
    if (after() > 20) return 'It filled without the choice';
    choose({ heart: ['closecall'] });
    if (after() < 99) return 'It did not fill';
  }),
  'overflow: full energy goes into one huge ability': rule(({ hero, dummy, choose, run, blows }) => {
    const near = dummy(1.5, 0, Infinity), far = dummy(-4, 0, Infinity);
    const spin = (energy) => { blows.length = 0; hero.place(near.pos.x - 1.5, near.pos.z, 0); hero.energy.current = energy; hero.act('whirl'); run(1.2); return blows.filter((b) => b.kind === 'whirl' && b.target === near).reduce((n, b) => n + b.damage, 0); };
    choose({ heart: ['overflow'] });
    const plain = spin(90), missed = !blows.some((b) => b.target === far), huge = spin(100);
    if (!missed) return 'A plain spin reached the far one';
    if (huge / plain < 2 || huge / plain > 3) return `It dealt ${(huge / plain).toFixed(2)} times the damage`;
    if (!blows.some((b) => b.target === far)) return 'It reached no further';
    if (hero.stats.now.reach !== 1) return `Afterwards the reach was still ${hero.stats.now.reach}`;
    if (hero.energy.current > 30) return `${hero.energy.current} energy was left`;
  }),
  'rooted: standing still, a blow interrupts nothing': rule(({ hero, choose, run, hurt }) => {
    choose({}); run(1); hurt(5, 1.6);
    if (hero.doing !== 'hit') return 'A heavy blow should interrupt a plain hero';
    run(2);
    choose({ heart: ['rooted'] }); run(1); hurt(5, 1.6);
    if (hero.doing === 'hit') return 'It interrupted all the same';
  }),
  'momentum: after a run the next attack is heavy, and only that one': rule(({ hero, dummy, choose, run, blows, way }) => {
    const swing = () => { blows.length = 0; dummy(hero.pos.x - places.world.map.spawn.x + 1.2, hero.pos.z - places.world.map.spawn.z, Infinity); hero.act('attack', Math.PI / 2); run(0.6); return Math.max(...blows.map((b) => b.damage / hero.stats.now.damage)); };
    choose({ heart: ['momentum'] });
    run(0.8, way(0, 1)); run(0.8, way(0, -1)); // there and back, so no wall is in the way
    const heavy = swing(), next = swing();
    if (heavy < 1.8) return `After the run it struck for ${heavy.toFixed(2)}`;
    if (next > 1.6) return `The next one struck for ${next.toFixed(2)}`;
  }),
  'in the thick: energy returns quickly with three close, not with two': rule(({ hero, dummy, choose, run }) => {
    choose({ heart: ['thick'] });
    const gain = () => { hero.energy.current = 0; hero.act('whirl'); run(1); return hero.energy.current; };
    dummy(3, 0, Infinity); dummy(-3, 0, Infinity);
    const two = gain(); dummy(0, -3, Infinity); const three = gain();
    if (three - two < 10) return `Two enemies: ${two.toFixed(1)}, three: ${three.toFixed(1)}`;
  }),
  'signs: each shows for as long as its state lasts, and none without the choice': rule(({ hero, dummy, choose, run, strike }) => {
    const on = () => { const { thick, ...s } = hero.heart.signs; return [...Object.keys(s).filter((k) => s[k]), ...(thick.length ? ['thick'] : [])].join(' '); }, lit = () => hero.effects.getObjectByName('heart signs').visible;
    const f = dummy(1.2, 0, Infinity);
    choose({});
    strike(f, 'slam'); hero.energy.fill(); run(1);
    if (on() || lit()) return `Without a choice it showed ${on() || 'something'}`;
    choose({ heart: ['rhythm'] });
    strike(f, 'slam'); run(3);
    if (on() !== 'rhythm' || !lit()) return `Three seconds after a chain it showed "${on()}"`;
    hero.act('whirl'); run(1.5);
    if (on() || lit()) return 'Rhythm still showed after the free ability';
    choose({ heart: ['overflow'] });
    strike(f, 'slam'); hero.energy.fill(); run(0.5);
    if (on() !== 'overflow' || !lit()) return `At full energy it showed "${on()}"`;
    hero.energy.current = 50; run(0.5);
    if (on() || lit()) return 'Overflow still showed at half energy';
    choose({ heart: ['rooted'] });
    strike(f, 'slam'); run(1);
    if (on() !== 'rooted' || !lit()) return `Standing still it showed "${on()}"`;
    run(8);
    if (on() || lit()) return 'Rooted still showed long after the fight';
    choose({ heart: ['thick'] });
    dummy(0, 1.5, Infinity); dummy(-1.5, 0, Infinity); run(0.5);
    if (on() !== 'thick' || !lit()) return `Among three it showed "${on()}"`;
    hero.place(hero.pos.x, hero.pos.z, 0);
    if (lit()) return 'It stayed when the hero was put somewhere else';
  }),
  'burning need: health pays for what is missing, but never the last of it': rule(({ hero, choose, run }) => {
    choose({}); hero.energy.current = 0;
    if (hero.affords('wave')) return 'It could be used without the choice';
    choose({ heart: ['need'] });
    const had = hero.health.current; hero.act('wave', 0); run(1 / 60);
    const paid = (had - hero.health.current) / hero.health.max;
    if (Math.abs(paid - 0.06) > 0.01) return `It took ${(paid * 100).toFixed(1)}% health`;
    hero.health.current = hero.health.max * 0.03; hero.energy.current = 0;
    if (hero.affords('leap')) return 'It could be paid with a life';
  }),
  'payback: striking back soon mends much of a wound, later nothing': rule(({ hero, dummy, choose, run, hurt, strike }) => {
    const f = dummy(1, 0, Infinity);
    choose({ heart: ['payback'] });
    const back = (wait) => { hero.health.heal(1e6); hurt(40); const low = hero.health.current; run(wait); for (let i = 0; i < 5; i++) strike(f, 'slash'); return hero.health.current - low; };
    const soon = back(0.1), late = back(3.5);
    if (Math.abs(soon - 24) > 1) return `Five blows gave back ${soon.toFixed(1)} of 40`;
    if (late > 1) return `After 3.5 s they still gave ${late.toFixed(1)}`;
  }),
  'not yet: one fatal blow a fight is survived': rule(({ hero, dummy, choose, run, hurt, count }) => {
    const f = dummy(2, 0);
    choose({ heart: ['notyet'] });
    hurt(1e4); run(0.1);
    if (hero.down) return 'The first one was fatal';
    if (!count('notyet', f)) return 'Nothing burst outward';
    hurt(1e4);
    if (hero.down) return 'The very next blow was fatal';
    run(9.5); hurt(1e4);
    if (hero.down) return 'After a rest it did not help again';
    run(2); hurt(1e4);
    if (!hero.down) return 'It helped twice in one fight';
    hero.act('rise'); run(2);
  }),
  'spreading: a touch jumps on when its bearer falls': rule(({ dummy, choose, on, strike }) => {
    const f = dummy(2, 0), next = dummy(4, 0), far = dummy(20, 0);
    choose({ whirl: ['alight'], heart: ['spreading'] });
    strike(f, 'whirl'); f.health.current = 0.5; strike(f, 'slash');
    if (on(next) !== 'alight' || on(far)) return `The next one was ${on(next)}, a far one ${on(far)}`;
  }),
  'self-answer: an ability sets off its own touch': rule(({ dummy, choose, run, count, strike }) => {
    const f = dummy(2, 0, Infinity);
    choose({ whirl: ['alight', 'burst'], heart: ['selfanswer'] });
    strike(f, 'whirl'); strike(f, 'whirl'); run(0.1);
    if (count('burst') !== 1) return `It burst ${count('burst')} times`;
  }),
  'finisher: the end of a chain leaves the latest touch': rule(({ dummy, choose, on, strike }) => {
    const f = dummy(2, 0), g = dummy(3, 0);
    choose({ whirl: ['held'], heart: ['finisher'] });
    strike(f, 'slam');
    if (on(f)) return 'It left a touch before any was used';
    strike(g, 'whirl'); strike(f, 'slash');
    if (on(f)) return 'An ordinary attack left a touch';
    strike(f, 'slam');
    if (on(f) !== 'held') return `It left ${on(f)}`;
  }),
  'blaze: three follow-ups make every ability ready, once': rule(({ hero, fight, dummy, choose, run, strike }) => {
    const f = dummy(2, 0, Infinity);
    choose({ whirl: ['alight'], wave: [undefined, 'burst'], heart: ['blaze'] });
    const answer = () => { fight.tell('act', { hero, move: 'wave' }); strike(f, 'whirl'); strike(f, 'wave'); };
    hero.act('star', 0, 5); run(1.6);
    answer(); answer();
    if (hero.ready('star') === 1) return 'Two were enough';
    answer();
    if (hero.ready('star') !== 1) return 'Three were not enough';
    hero.act('star', 0, 5); run(1.6); answer(); answer(); answer();
    if (hero.ready('star') === 1) return 'It happened twice in a row';
  }),
  'shared light: a follow-up mends the hero and friends': rule(({ hero, fight, dummy, choose, strike }) => {
    const f = dummy(2, 0, Infinity), friend = dummy(1, 1); friend.side = 'hero'; friend.health.current = 1e4;
    choose({ whirl: ['alight'], wave: [undefined, 'burst'], heart: ['shared'] });
    hero.health.current = 40;
    fight.tell('act', { hero, move: 'wave' }); strike(f, 'whirl'); strike(f, 'wave');
    if (Math.abs(hero.health.current - 40 - hero.health.max * 0.05) > 0.5) return `The hero has ${hero.health.current} health`;
    if (friend.health.current <= 1e4) return 'A friend was left out';
  }),
  'on the brink: only at low health do plain attacks set off touches': rule(({ hero, dummy, choose, run, count, strike }) => {
    const f = dummy(2, 0, Infinity);
    choose({ whirl: ['alight'], heart: ['brink'] });
    strike(f, 'whirl'); strike(f, 'slash'); run(0.05);
    if (count('burst')) return 'It worked at full health';
    hero.health.current = 20; strike(f, 'slash'); run(0.05);
    if (count('burst') !== 1) return `It burst ${count('burst')} times`;
  }),
};
