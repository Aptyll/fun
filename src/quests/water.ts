import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { HESTER, STAND } from '../folk/hester';
import { Folk } from '../folk/folk';
import { at, drained, LOWER, TURN, turning } from '../maps/moonwater/plan';
import { block, heightAt } from '../world/layout';
import { Echo } from './echo';
import { Parts } from './parts';
import type { Errand, Here } from './quests';
import { Rush } from './rush';

const ID = 'water';
enum Step { Unasked, Asked, Open, Done }
const RISE = 0.92; // metres a gate lifts
const SUNK = [0, 0.12, 0.22, 0.35]; // metres the garden's water has gone down after each gate
const CLEAR = new THREE.Color(0.16, 0.42, 0.52);

// Hester keeps count of everything, and puts herself right.
const LINES = {
  ask: [
    'Mind the lilies! Forty-one of them. Forty-two. One has only just come up.',
    'We shut the gates to save the water, you see. Three gates. And the garden has been drowning politely ever since.',
    'I haven’t the strength for the wheels, nor the heart, if I’m exact. Would you? Begin at the bottom. Water wants somewhere to go before it will go anywhere.',
  ],
  going: [
    ['Three to open. The lowest is down the steps, by the edge.'],
    ['One open, two to go. Next is the canal, just here.'],
    ['The last is at the lily pool. Up there. Eleven steps. Twelve, for you.'],
  ],
  wrong: 'Not that one yet! Where would it go? Lowest first!',
  done: [
    'Listen to it. It’s running all the way down to somebody’s valley.',
    'I kept it for years, so there would be enough. And it was only ever enough when it moved.',
    'Maren said someone would come. She ate two pears, no, three, and left her supper for whoever was next.',
  ],
  thanks: ['That supper is yours. It has been kept warm. Well. It has been kept.'],
  after: ['Forty-three. Another one has come up. I shall need a longer list.'],
};

/** The three gates, lowest first, in garden axes, with how far each is turned from the terraces and what Hester calls when it opens. */
const GATES: { u: number; v: number; turn: number; call: string }[] = [
  { u: -16.4, v: 12.6, turn: 0, call: 'That’s one! Oh, hark at it!' },
  { u: -16.3, v: -2.4, turn: 0, call: 'Two! Now the lilies!' },
  { u: -7.6, v: -2.2, turn: 0, call: 'Three! That’s all three! I counted!' },
];

/** The drowned garden: open its gates from the bottom up, so that the water kept here can go on to those who wait for it. */
export function letItRun({ world, hero, fight, log, sparks, talk, pipe, fx, combat }: Here): Errand {
  const p = log.of(ID), parts = new Parts(), echo = new Echo(pipe);
  const step = (s: Step) => { p.step = s; log.save(); }, reward = () => hero.stats.set('quest:water', { add: { healthOnKill: 3 } });
  const hester = new Folk(HESTER, ...STAND);
  world.solid.add(hester.root);
  fx.add(echo.group);

  let missed = 0, idle = 0, hush = 0; // wrong gates tried, seconds since a wheel was turned, and seconds that Hester has the word
  const next = () => p.found.length;
  const gates = GATES.map((g, i) => {
    const [x, z] = at(g.u, g.v), turn = TURN + g.turn, y = heightAt(x, z), root = Parts.group(world.solid, x, y, z, turn);
    const leaf = Parts.group(root), wheel = Parts.group(root, 0, 1.61, 0.46);
    parts.put(root, 'sluice', { fixed: true }); parts.put(leaf, 'sluice_gate', { shadow: false }); parts.put(wheel, 'sluice_wheel', { shadow: false });
    const side = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)), front = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), foot = new THREE.Vector3(x, y, z);
    for (const s of [-0.98, 0, 0.98]) block(x + side.x * s, z + side.z * s, 0.42);
    const rush = new Rush(pipe, foot.clone().addScaledVector(front, 0.1).setY(Math.max(y, i ? y : LOWER - 0.12) + 0.13), turn, 1.1, 3.0);
    fx.add(rush.mesh);
    const open = p.found.includes(i);
    const gate = { foot, front, leaf, wheel, rush, open, high: open ? 1 : 0, tried: 0 };
    talk.offer({
      at: foot, height: 2.1, reach: 2.2,
      label: () => (gate.open || gate.tried || hush > 0 || p.step >= Step.Open || fight.within('enemy', hero.pos, 6).length ? '' : 'Turn the wheel'),
      run() {
        idle = 0;
        sounds.play('chest.open', { at: foot, pitch: -7, gain: 3 });
        if (i === next()) { gate.open = true; if (p.step === Step.Unasked) step(Step.Asked); } // turning it before anyone asked is just as welcome
        else { gate.tried = 1.5; missed++; }
      },
    });
    return gate;
  });
  if (p.step === Step.Done) { hester.flame = 1; reward(); }

  drained.value = SUNK[next()];
  turning.value = p.step >= Step.Open ? 1 : 0;
  talk.add({
    who: hester,
    news: () => p.step === Step.Unasked || p.step === Step.Open,
    begin() {
      if (p.step === Step.Open) return { lines: LINES.done, then: () => {
        step(Step.Done); reward(); hester.cheer();
        hero.health.heal(hero.health.max);
        talk.say(hester, LINES.thanks, 'Every foe you beat gives you back 3 more health');
      } };
      if (p.step === Step.Unasked) return { lines: LINES.ask, then: () => step(Step.Asked) };
      return { lines: p.step === Step.Asked ? LINES.going[Math.min(2, next())] : LINES.after };
    },
  });

  return {
    folk: [hester], parts,
    update(dt, t) {
      hush -= dt;
      gates.forEach((g, i) => {
        const was = g.high;
        if (g.tried > 0) {
          // the wrong one: it lifts, the water behind it surges, and its weight slams the gate shut
          g.tried = Math.max(0, g.tried - dt);
          g.high = g.tried > 0.16 ? Math.min(0.42, g.high + dt * 0.7) : g.tried * 2.6 * Math.min(1, g.high * 4);
          if (g.tried === 0) {
            g.high = 0;
            sounds.play('break.wood', { at: g.foot, pitch: -9, gain: 3 });
            combat.jolt(new THREE.Vector3(0, -0.10, 0.05));
            combat.dust(g.foot.clone().addScaledVector(g.front, 0.6).setY(g.foot.y + 0.2), 'stone', 5);
            hush = 3;
            talk.call(hester, LINES.wrong);
          }
        } else if (g.open && g.high < 1) {
          g.high = Math.min(1, g.high + dt / 2.4);
          if (g.high === 1) {
            p.found.push(i); log.save();
            echo.send(g.foot, CLEAR, { reach: 24, speed: 9 });
            sounds.play('puzzle.solved', { at: g.foot, pitch: -5 });
            world.wildlife.startle(g.foot.x, g.foot.z, 7);
            talk.call(hester, GATES[i].call);
            if (p.found.length === GATES.length) step(Step.Open);
          }
        }
        g.leaf.position.y = g.high * RISE;
        g.wheel.rotation.z += (g.high - was) * -7;
        const want = g.tried > 0.16 ? 1.8 * Math.min(1, g.high * 4) : g.high < 1 ? g.high * 1.5 : 1;
        g.rush.flow.value += (want - g.rush.flow.value) * (1 - Math.exp(-(want > g.rush.flow.value ? 5 : 2) * dt));
        g.rush.update();
      });
      drained.value += (SUNK[next()] - drained.value) * (1 - Math.exp(-0.5 * dt));
      turning.value += ((p.step >= Step.Open ? 1 : 0) - turning.value) * (1 - Math.exp(-0.4 * dt)); // the great wheel only turns in water that moves

      hester.hail = p.step === Step.Unasked || p.step === Step.Open;
      hester.flame += ((p.step === Step.Done ? 1 : 0) - hester.flame) * (1 - Math.exp(-2.5 * dt));
      hester.speaking = talk.with === hester;
      hester.update(dt, t, hero.pos);

      // finding the way is the puzzle, so the light only helps someone who is stuck
      if (p.step === Step.Asked) idle += dt;
      const fighting = fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep);
      const to = talk.with || fighting ? null : p.step === Step.Open ? hester.pos : p.step === Step.Asked && next() < GATES.length && (missed > 1 || idle > 75) ? gates[next()].foot : null;
      sparks.lead(hero.pos, to, dt, t);
      parts.update(dt);
      echo.update(t);
    },
    dispose() { hester.dispose(); parts.dispose(); echo.dispose(); gates.forEach((g) => g.rush.dispose()); },
  };
}
