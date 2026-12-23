import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { mixer } from '../audio/mixer';
import { ANSEL, STAND } from '../folk/ansel';
import { Folk } from '../folk/folk';
import type { Fighter } from '../game/combat';
import { Health } from '../game/health';
import { GREAT_BELL } from '../maps/bellfrost/bell';
import { print } from '../maps/bellfrost';
import { BELL } from '../maps/bellfrost/plan';
import { found } from '../props/found';
import { PropGlow, Shine } from '../props/glow';
import { heightAt, type P2 } from '../world/layout';
import { Echo } from './echo';
import { Parts } from './parts';
import type { Errand, Here } from './quests';
import { Walker } from './walker';

const ID = 'bell';
enum Step { Unasked, Asked, Calling, Home, Done }
const CRUST = 3; // blows until the ice is off
const CARRY = 7.5; // seconds a ring is heard out in the snow
const LIGHT = 5.5; // the hero's own light also leads anyone this close
const FLAME = new THREE.Color(1.0, 0.5, 0.18), GOLD = new THREE.Color(0.72, 0.38, 0.14), FROST = new THREE.Color(0.30, 0.52, 0.72);

// Ansel whispers, in very short sentences, and is sorry about the noise.
const LINES = {
  ask: [
    'Oh. Hello. Was I too loud? Sorry.',
    'I ring the bell here. I did. They said the mist might hear it. So I stopped.',
    'People used to walk home by that bell. They’re still out there. Please. Hit it. Hit it hard. I never could.',
  ],
  asked: ['Across the ice. Past the last lamp. It’s frozen stiff, so you may have to hit it more than once. Sorry.'],
  calling: ['I can hear it! So can they. Keep it ringing. They only walk while they hear it.'],
  home: [
    'That was so loud.',
    'It was wonderful.',
    'They say a woman found them. Maren. She told them to sit close and wait for a bell. There was no bell. She said there would be.',
  ],
  thanks: ['I’m going to ring it every night now. Sorry. No. I’m not sorry.'],
  after: [
    ['They’re warm now. Listen to them. So noisy. It’s nice.', 'Go on, little ember. If you get lost, I’ll ring.'],
    ['I rang it. Myself. Just once. Then once more.'],
    ['I made soup. Four bowls. I never needed four bowls before.'],
  ],
  // the boss on the lake (docs/BELLWETHER.md): nobody has to meet it
  sheep: ['There was a sheep. A big one. It walked ahead of everyone. It followed my bell.', 'It’s out on the lake now, by the falls. Its own bell froze. I think it’s waiting to hear it again.'],
  freed: ['Two bells last night. Mine and the sheep’s. Sorry. We’re both very happy.'],
};

/** Where each of the lost comes from, the way they take to the bell, and where they end up by the cabin. */
const LOST: { shape: 0 | 1 | 2; tint: string; from: P2; way: P2[]; bell: P2; home: P2; call: string }[] = [
  { shape: 1, tint: '#c9d2ee', from: [13.4, 9.4], way: [[16.0, 4.6], [17.0, -0.8], [20.4, -1.8]], bell: [23.4, 0.2], home: [-18.2, -3.4], call: 'A bell! Is that a bell?' },
  { shape: 0, tint: '#f0c8a8', from: [4.6, 12.6], way: [[9.6, 11.4], [13.4, 8.8], [16.0, 4.4], [17.0, -0.8], [20.6, -2.2]], bell: [25.0, 1.2], home: [-17.0, -3.0], call: 'This way! Hold hands!' },
  { shape: 2, tint: '#ffd9a0', from: [3.6, 13.4], way: [[8.8, 12.0], [13.0, 9.2], [15.8, 4.8], [16.8, -0.4], [20.4, -1.6]], bell: [26.0, 0.8], home: [-13.4, -2.4], call: 'Ring it again! Ring it again!' },
  { shape: 0, tint: '#b8c8c0', from: [-2.6, 5.4], way: [[3.0, 2.6], [10.4, 0.6], [15.0, -0.6], [20.0, -2.6]], bell: [27.8, 1.0], home: [-12.8, -1.2], call: 'I can hear home.' },
];

/** The silent bell: free it from the ice, then keep it ringing while the lost find their way in from the snow. */
export function ringTheBell({ world, hero, fight, log, sparks, talk, pipe, fx, combat }: Here): Errand {
  const p = log.of(ID), parts = new Parts(), glow = new PropGlow(pipe), echo = new Echo(pipe), swing = world.solid.getObjectByName(GREAT_BELL)!;
  const ansel = new Folk(ANSEL, ...STAND), foot = new THREE.Vector3(BELL[0], heightAt(...BELL), BELL[1]), lip = foot.clone().setY(foot.y + 3.0);
  const step = (s: Step) => { p.step = s; log.save(); }, reward = () => hero.stats.set('quest:bell', { add: { armour: 10 } });
  fx.add(glow.mesh, echo.group);
  world.solid.add(ansel.root);
  // the cabin's window already lights this spot and the map has no lamp to spare, so his lantern shines without one
  ansel.lamp.removeFromParent();
  const halo = glow.add(Shine.Halo, ansel.pos, FLAME, 1.3), pool = glow.add(Shine.Pool, ansel.pos, FLAME, 2.8);

  // --- the crust of ice, in three pieces that come off one blow at a time
  const crust = [0, 1, 2].map((k) => { const g = Parts.group(swing); g.rotation.y = 0.5; parts.put(g, `bell_ice${k}`); return g; });
  let blows = p.step >= Step.Calling ? CRUST : 0;
  const shed = () => crust.forEach((g, k) => { g.visible = k >= blows; });
  shed();

  const lost = LOST.map((l) => { const w = new Walker(parts, world.solid, glow, l.shape, new THREE.Color(l.tint)); w.onStep = print; return w; });
  const rest = () => lost.forEach((w, i) => { const [x, z] = LOST[i].home; w.stand(x, z, Math.atan2(ansel.pos.x - x, ansel.pos.z + 3 - z), true); });
  const start = (w: Walker, i: number) => { const { from: [x, z], way, bell } = LOST[i]; w.stand(x, z, 1.5); w.walk([...way, bell], Math.atan2(foot.x - bell[0], foot.z - bell[1])); };
  const goHome = () => lost.forEach((w, i) => w.walk([[20.4, -2.4], [15.0, -0.4 + i * 0.3], [10.0, 0.8], [0, 1.6 + i * 0.25], [-9.8, 1.2], [-14.6, 0.8], LOST[i].home], Math.atan2(ansel.pos.x - LOST[i].home[0], ansel.pos.z + 3 - LOST[i].home[1])));
  let since = 99, power = 0, phase = 0, voice = 0, called = 0, silent = 0; // seconds since the last ring, how far it swings, how clearly it is heard

  if (p.step >= Step.Home) rest();
  if (p.step === Step.Done) { ansel.flame = 1; reward(); }
  if (p.step === Step.Calling) lost.forEach((w, i) => { if (p.found.includes(i)) { const [x, z] = LOST[i].bell; w.stand(x, z, 0, true); } }); // the others set out again at the next ring

  const ring = () => {
    if (blows < CRUST) {
      crust[blows].visible = false;
      for (const s of [-0.9, 0, 0.9]) combat.impact(lip.clone().add(new THREE.Vector3(s, 0.7 - Math.abs(s), 1.2)), { surface: 'stone', power: 1.2, floor: foot.y });
      combat.dust(foot.clone().setY(foot.y + 0.3), 'stone', 8);
      sounds.play('break.arcane', { at: foot, pitch: 5, gain: 2 });
      sounds.play('puzzle.bell', { at: foot, pitch: -20, gain: -10 });
      power = 0.05 * (blows + 1); since = 0;
      echo.send(foot, FROST, { reach: 7, speed: 12 });
      if (++blows < CRUST) return;
    }
    // the way it swings carries on; each blow only gives it more
    phase = Math.abs(Math.sin(phase)) < 0.05 ? 0 : phase;
    power = Math.min(0.46, power * Math.exp(-0.22 * since) + 0.34); since = 0; voice = 1;
    mixer.duck('music', 7, 2.4);
    for (const [pitch, gain, delay] of [[-14, 5, 0], [-26, 6, 0], [-2, -7, 0.02], [-14, -6, 1.5]]) sounds.play('puzzle.bell', { at: { x: hero.pos.x + (foot.x - hero.pos.x) * 0.3, z: hero.pos.z }, pitch, gain, delay });
    echo.send(foot, GOLD, { reach: 52, speed: 15 });
    world.wildlife.startle(foot.x, foot.z, 18);
    if (p.step < Step.Calling) step(Step.Calling); // ringing it before anyone asked is just as welcome
  };
  const target: Fighter = { side: 'prop', kind: 'great-bell', pos: foot, radius: 1.35, height: 4, health: new Health(1e9), surface: 'metal', weight: Infinity, hurt: ring };
  fight.add(target);
  talk.offer({
    at: foot, height: 2.2, reach: 3.2,
    label: () => (p.step < Step.Home && !fight.within('enemy', hero.pos, 6).length ? (blows < CRUST ? 'Strike the bell' : voice < 0.55 ? 'Ring it again' : '') : ''),
    run: () => hero.act('attack', Math.atan2(foot.x - hero.pos.x, foot.z - hero.pos.z)),
  });

  talk.add({
    who: ansel,
    news: () => p.step === Step.Unasked || p.step === Step.Home,
    begin() {
      if (p.step === Step.Home) return { lines: LINES.home, then: () => {
        step(Step.Done); reward(); ansel.cheer();
        hero.health.heal(hero.health.max);
        talk.say(ansel, LINES.thanks, 'Blows hurt you less: armour grows by 10');
      } };
      if (p.step === Step.Unasked) return { lines: LINES.ask, then: () => step(Step.Asked) };
      return { lines: p.step === Step.Asked ? LINES.asked : p.step === Step.Calling ? LINES.calling : ansel.next([found.has('boss/bellwether') ? LINES.freed : LINES.sheep, ...LINES.after]) };
    },
  });

  const way = new THREE.Vector3();
  return {
    folk: [ansel], parts,
    update(dt, t) {
      since += dt; phase += dt * 2.55;
      const a = power * Math.exp(-0.22 * since);
      swing.rotation.x = a > 0.002 ? a * Math.sin(phase) : 0;
      if (a <= 0.002) phase = 0;
      voice = Math.max(0, voice - dt / CARRY);

      if (p.step === Step.Calling) {
        // they set out one after another, each at a ring they can hear
        called += voice > 0 ? dt : 0;
        lost.forEach((w, i) => {
          if (!w.seen && voice > 0.3 && called > i * 2.2) { start(w, i); talk.call(w, LOST[i].call); }
          if (w.seen && !w.walking && !p.found.includes(i)) { p.found.push(i); log.save(); sparks.burst(w.pos.clone().setY(w.pos.y + 1), t, 12, 0.8); }
        });
        silent = voice > 0.2 ? 0 : silent + dt;
        const waiting = lost.find((w) => w.walking);
        if (silent > 5 && waiting) { talk.call(waiting, 'It stopped. Which way?'); silent = -12; }
        if (p.found.length === lost.length) { step(Step.Home); talk.call(lost[1], 'That’s all of us. Come and get warm!'); goHome(); }
      }
      for (const w of lost) {
        const near = Math.hypot(w.pos.x - hero.pos.x, w.pos.z - hero.pos.z) < LIGHT && !hero.down;
        w.update(dt, t, p.step >= Step.Home || near ? 1 : voice);
      }

      ansel.hail = p.step === Step.Unasked || p.step === Step.Home;
      ansel.flame += ((p.step === Step.Done ? 1 : 0) - ansel.flame) * (1 - Math.exp(-2.5 * dt));
      ansel.speaking = talk.with === ansel;
      ansel.update(dt, t, hero.pos);
      if (ansel.here) { ansel.lamp.removeFromParent(); ansel.lanternAt(halo.at); } // his model hangs the lamp up again when it arrives
      halo.power = ansel.here ? ansel.flame * 0.9 : 0;
      pool.at.set(halo.at.x, ansel.pos.y + 0.08, halo.at.z); pool.power = halo.power * 0.6;

      const fighting = fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep);
      const to = talk.with || fighting ? null : p.step === Step.Asked ? foot : p.step === Step.Home ? ansel.pos : null;
      sparks.lead(hero.pos, to && way.copy(to), dt, t);
      parts.update(dt);
      echo.update(t);
      glow.update();
    },
    dispose() { fight.remove(target); ansel.dispose(); parts.dispose(); glow.dispose(); echo.dispose(); },
  };
}
