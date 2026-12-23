import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { floorAt, glide } from '../game/ground';
import { BLOWS, KNOCK } from '../hero/gestures';
import { social } from '../social/social';
import { CALLS } from '../story/firsthour';
import type { Villager } from '../villagers/villager';
import type { Here } from './quests';
import { villageLit } from './villages';

/** Remembered for good: the hero knocked at a door in the dark village. */
export const KNOCKED = 'hearthwick.knocked';

const HEARS = 13; // metres from Nell at which she hears steps, and stops
const STILL = 2, BREATH = 3; // seconds she listens after a knock, and before she calls out
const ASIDE = 1.2; // metres from the middle of a home's open way to where a hand reaches the post
const LOST = 40; // seconds after which the guide helps whoever has not found her
const CARRIES = 9; // metres: the mist hides how far away the sound is, and only its side can be told
const ROUND = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0]; // which blows of her hands are heard, so that it never settles into a beat

/**
 * Somebody in the dark: a dull thumping in the mist, homes with nobody in them, and doors to knock on. A knock makes it stop for a moment. When the hero
 * comes near, it stops by itself, and out of the silence Nell calls. It was dough. All of this is only there until the two have met.
 */
export function somebodyInTheDark({ world, hero, talk }: Here, nell: Villager) {
  const { memory } = talk, over = () => villageLit(world.map.id) || memory.has('nell.met'), side = new THREE.Vector3();
  let gone = over(), alone = 0, still = 0, blow = 0, heard = -1, called = gone; // `heard`: seconds since she heard the hero come
  let knock: { t: number; door: THREE.Vector3; heading: number } | null = null;

  if (!gone) {
    nell.onStrike = () => {
      if (gone || still > 0 || heard >= 0 || !ROUND[blow++ % ROUND.length]) return;
      side.subVectors(nell.pos, hero.pos).setY(0);
      sounds.play('dough.village', { at: side.setLength(Math.min(side.length(), CARRIES)).add(hero.pos), delay: Math.random() * 0.16 });
    };
    for (const { door, mark } of world.village!.def.homes) {
      if (!door || !mark || mark.pale) continue; // nobody lives behind the others yet
      const heading = door.heading + Math.PI, x = door.x + Math.sin(heading) * ASIDE, z = door.z + Math.cos(heading) * ASIDE, at = new THREE.Vector3(x, floorAt(x, z), z);
      talk.offer({
        at, height: 1.9, reach: 1.7,
        label: () => (gone || knock ? '' : 'Knock'),
        run() { if (social.knock()) knock = { t: 0, door: at, heading }; },
      });
    }
  }

  const rap = (dt: number) => {
    const k = knock!, before = k.t, turn = Math.atan2(Math.sin(k.heading - hero.heading), Math.cos(k.heading - hero.heading));
    k.t += dt;
    if (Math.hypot(hero.vel.x, hero.vel.z) > 0.8) { knock = null; return; } // walked off, and the hand comes down
    const near = 1 - Math.exp(-10 * dt);
    hero.heading += turn * near;
    if (k.t < BLOWS[0]) glide(hero.pos, (k.door.x - hero.pos.x) * near, (k.door.z - hero.pos.z) * near);
    BLOWS.forEach((s, i) => { if (before < s && k.t >= s) { sounds.play('knock.village', { at: k.door, take: i }); still = STILL; memory.add(KNOCKED); } });
    if (k.t > KNOCK.length) knock = null;
  };

  return {
    /** While it lasts, nothing on screen explains anything. */
    get quiet() { return !gone && !called && alone < LOST; },
    update(dt: number) {
      if (gone) return;
      if (over()) { gone = true; nell.onStrike = undefined; return; }
      alone += dt; still -= dt;
      if (knock) rap(dt);
      if (heard < 0 && Math.hypot(hero.pos.x - nell.pos.x, hero.pos.z - nell.pos.z) < HEARS) heard = 0;
      else if (heard >= 0 && !called && !talk.with && !knock && still <= 0 && (heard += dt) > BREATH) { called = true; talk.call(nell, CALLS.nell, 6); }
    },
    dispose() { gone = true; nell.onStrike = undefined; },
  };
}
