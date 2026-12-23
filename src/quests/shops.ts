import * as THREE from 'three';
import { hammer } from '../maps/town/buildings';
import { ANVIL, KEEPERS } from '../maps/town/plan';
import type { Conversation, Memory } from '../talk/conversation';
import { PEOPLE } from '../villagers/people';
import { Villager } from '../villagers/villager';
import type { Errand, Here, Shop } from './quests';

// Orla the smith and Pim the trader. They come home with everyone else, so nobody stands at the anvil while the great lamp is dark.

const GIFT = 4; // embers: enough to strengthen a first find once

/** The next of several things to say, from the first again after the last. */
const turns = (lines: string[]) => { let n = 0; return () => [lines[n++ % lines.length]]; };

const orla = (shop: Shop): Conversation => ({
  start: (m) => (m.has('orla.gift') ? 'again' : 'hello'),
  parts: {
    hello: {
      say: [{ text: 'It was you who lit it. I could see to find my hammer again.', face: 'glad' }],
      replies: [{ text: 'Could you look at my gear?', to: 'gift' }, { text: 'How did you find your way back?', to: 'way' }],
    },
    way: { say: ['We tied ourselves to one rope and hummed, so nobody would let go. I hum very badly. It kept people awake.'], to: 'hello' },
    gift: {
      say: ['Metal only wants warming. Then it can be more than it was.', { text: 'These embers were still in the cold forge. The first time is on me.', face: 'glad' }],
      remember: 'orla.gift', run() { shop.gain(GIFT); shop.forge(); },
    },
    again: { say: turns(['Lay it on the anvil. Gently, now.', 'Nothing gets spoiled here. I only ever make it better.', 'Let me see what the road has done to it.']), run: shop.forge },
  },
});

const pim = (shop: Shop, name: string): Conversation => {
  const open = () => shop.market(name);
  return {
    start: (m) => (m.has('pim.met') ? 'again' : 'hello'),
    parts: {
      hello: {
        say: [{ text: 'A customer! I packed for market nine days ago, and I have not sold so much as a button.', face: 'glad' }],
        replies: [{ text: 'Show me what you have.', to: 'show' }, { text: 'What will you never sell?', to: 'last' }],
      },
      last: { say: ['The last of anything. Somebody always comes running for the last one, and I like to have it.'], to: 'hello' },
      show: { say: ['Looking costs nothing. I put out new things when you have been busy on the road.'], remember: 'pim.met', run: open },
      again: { say: turns(['Back again! Things look better the second time.', 'Take your time. The lamp is on.', 'I kept the good ones at the front for you.']), run: open },
    },
  };
};

export function keepShop({ world, hero, talk, shop }: Here): Errand {
  const keeper = (look: (typeof PEOPLE)['orla' | 'pim'], at: { x: number; z: number; heading: number }) => new Villager(look, at.x, at.z, at.heading);
  const smith = keeper(PEOPLE.orla, KEEPERS.smith), trader = keeper(PEOPLE.pim, KEEPERS.trader), both = [smith, trader];
  const { village } = world, told: Memory = talk.memory, anvil = new THREE.Vector3(ANVIL.x, smith.pos.y, ANVIL.z);
  smith.hold(hammer(), 'handR', new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.13, 0.02)); // across the fist, head forwards

  let home = false;
  const settle = () => {
    home = true;
    for (const f of both) { world.solid.add(f.root); void f.arrive(); }
    const work = orla(shop), wares = pim(shop, trader.def.name);
    talk.add({ who: smith, news: () => !told.has('orla.gift'), begin: () => work });
    talk.add({ who: trader, news: () => !told.has('pim.met'), begin: () => wares });
  };

  return {
    get folk() { return home ? both : []; },
    update(dt) {
      if (!home) { if (!village || village.awake) settle(); else return; }
      for (const f of both) f.speaking = talk.with === f;
      trader.hail = !told.has('pim.met'); // Orla has her hands full, and works on
      // she lays the hammer to rest for whoever comes close, and he turns to them beside his wares
      const near = Math.hypot(hero.pos.x - smith.pos.x, hero.pos.z - smith.pos.z) < 3.2;
      smith.work(near ? undefined : 'hammer');
      smith.turnTowards(near ? hero.pos : anvil);
      if (trader.speaking) trader.turnTowards(hero.pos); else trader.turnTo(KEEPERS.trader.heading);
      for (const f of both) f.update(dt, hero.pos);
    },
    dispose() { both.forEach((f) => f.dispose()); },
  };
}
