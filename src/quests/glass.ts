import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { UMBER, STAND } from '../folk/umber';
import { Folk } from '../folk/folk';
import { wrap } from '../game/ease';
import { ELDER } from '../maps/glasswood/plan';
import { PropGlow, Shine } from '../props/glow';
import { block, BLOCKERS, heightAt, type P2 } from '../world/layout';
import { Beam } from './beam';
import { Parts } from './parts';
import type { Errand, Here } from './quests';

const ID = 'glass';
enum Step { Unasked, Asked, Lit, Done }
const EYE = 1.36; // height of the glasses' middle
const TURN = Math.PI / 4; // one push of a glass
const FAR = 13; // metres light goes when nothing is in its way
const DAY = new THREE.Color(1.0, 0.80, 0.46);

// Umber knows the cave by warmth and by ear, and asks more than she tells.
const LINES = {
  ask: [
    'Come closer, let me feel you. Ah. Warm. I had forgotten warm.',
    'I taught Tallow to blow glass. Steady hands, frightened heart.', 'Down past the neck of rock now, with every light that would fit in a sack. And no way back out, I think.',
    'This old tree still holds a little daylight. Turn my three glasses, one to the next, and send it down there.', 'Would you do that, for someone who did wrong?',
  ],
  going: ['Follow the light to the first glass and turn it till it finds the second. Listen. A true line hums.'],
  lit: 'Oh. There it goes.',
  done: [
    'There. Do you feel that? It’s gone right through, all the way down.',
    'A woman named Maren sat with me a while. She told me what Tallow was like as a child. Now, how would she know that?',
    'When you meet Tallow, be strong. Then be kind. In that order, if you must have an order.',
  ],
  thanks: ['Hold still. There. I’ve put a little of that daylight in your blade.'],
  after: [
    ['Still warm. Go on, little ember. The light is ahead of you now.'],
    ['Do you hear the glasses? All three, ringing true. I had thought it was my ears that had gone flat…'],
    ['I’ve started a new lamp. Small. Would you say it leans? No, don’t tell me…'],
  ],
};

/** The three glasses, what the last one must point at, and how many pushes each is off at first: few, because looking at the light is the fun and pushing is not. */
const GLASSES: P2[] = [[-5, 4], [-18, 1], [-25, 6]];
const DEEP: P2 = [-49.5, -1];
const OFF = [1, 2, 3];

/** The dark cave: bend the last daylight from glass to glass, down to the one who took all the others. */
export function sendTheLight({ world, hero, fight, log, sparks, talk, pipe, fx }: Here): Errand {
  const p = log.of(ID), parts = new Parts(), glow = new PropGlow(pipe);
  const step = (s: Step) => { p.step = s; log.save(); }, reward = () => hero.stats.set('quest:glass', { more: { damage: 0.15 } });
  const umber = new Folk(UMBER, ...STAND);
  world.solid.add(umber.root);
  fx.add(glow.mesh);

  const root = new THREE.Vector3(ELDER.x + 1.2, heightAt(ELDER.x, ELDER.z) + 4.2, ELDER.z + 1.4), first = new Beam(pipe, DAY, 0.5);
  first.from.value.copy(root);
  fx.add(first.mesh);

  const spots = GLASSES.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z));
  first.to.value.copy(spots[0]).setY(spots[0].y + EYE);
  const glasses = spots.map((foot, i) => {
    const [nx, nz] = GLASSES[i + 1] ?? DEEP, aim = Math.atan2(nx - foot.x, nz - foot.z), last = i === spots.length - 1;
    const stand = Parts.group(world.solid, foot.x, foot.y, foot.z, i), head = Parts.group(world.solid, foot.x, foot.y, foot.z), shine = { value: 0 };
    parts.put(stand, 'stand', { fixed: true }); parts.put(head, 'lens', { shadow: false }); parts.put(head, 'lens_glass', { lit: shine });
    block(foot.x, foot.z, 0.45);
    const beam = new Beam(pipe, DAY, 0.42, last ? 1 : 0), eye = foot.clone().setY(foot.y + EYE);
    beam.from.value.copy(eye);
    fx.add(beam.mesh);
    const g = { foot, aim, shine, head, beam, eye, last, off: p.found.includes(i) || p.step >= Step.Lit ? 0 : OFF[i], at: 0, fed: false, halo: glow.add(Shine.Halo, eye, DAY, 1.5), spot: glow.add(Shine.Halo, eye, DAY, 1.1) };
    g.at = aim + g.off * TURN;
    talk.offer({
      at: foot, height: 2.1, reach: 2.2,
      label: () => (!g.off || p.step >= Step.Lit || fight.within('enemy', hero.pos, 6).length ? '' : 'Turn the glass'), // one that is right stays right
      run() {
        g.off = (g.off + 7) % 8;
        p.found = glasses.flatMap((o, k) => (o.off ? [] : [k]));
        log.save();
        sounds.play('puzzle.bell', { at: foot, pitch: g.off ? 14 : 5 + i * 4, gain: g.off ? -14 : 0 });
        if (p.step === Step.Unasked) step(Step.Asked); // sending the light before anyone asked is just as welcome
      },
    });
    return g;
  });

  /** How far light from glass `i` gets on its heading before a trunk or a stone stops it. */
  const reach = (i: number) => {
    const g = glasses[i];
    if (!g.off) return g.last ? FAR + 6 : Math.hypot(glasses[i + 1].foot.x - g.foot.x, glasses[i + 1].foot.z - g.foot.z);
    const dx = Math.sin(g.at), dz = Math.cos(g.at);
    let far = FAR;
    for (const b of BLOCKERS) {
      const x = b.x - g.foot.x, z = b.z - g.foot.z, along = x * dx + z * dz, by = Math.abs(x * dz - z * dx);
      if (along > 0.6 && by < b.r) far = Math.min(far, along - Math.sqrt(b.r * b.r - by * by));
    }
    return far;
  };
  if (p.step === Step.Done) { umber.flame = 1; reward(); }

  talk.add({
    who: umber,
    news: () => p.step === Step.Unasked || p.step === Step.Lit,
    begin() {
      if (p.step === Step.Lit) return { lines: LINES.done, then: () => {
        step(Step.Done); reward(); umber.cheer();
        hero.health.heal(hero.health.max);
        talk.say(umber, LINES.thanks, 'You strike 15% harder');
      } };
      if (p.step === Step.Unasked) return { lines: LINES.ask, then: () => step(Step.Asked) };
      return { lines: p.step === Step.Asked ? LINES.going : umber.next(LINES.after) };
    },
  });

  return {
    folk: [umber], parts,
    update(dt, t) {
      const ease = (k: number) => 1 - Math.exp(-k * dt);
      first.power.value += (0.55 - first.power.value) * ease(1.5);
      first.update();
      let fed = true; // light reaches the first glass from the tree
      glasses.forEach((g, i) => {
        const want = g.aim + g.off * TURN;
        g.at += wrap(want - g.at) * ease(9);
        g.head.rotation.y = g.at;
        g.fed = fed;
        const still = Math.abs(Math.sin(want - g.at)) < 0.02;
        g.shine.value += ((fed ? 2.4 : 0.15) - g.shine.value) * ease(5);
        g.beam.power.value += ((fed ? (g.off ? 0.36 : 0.62) : 0) - g.beam.power.value) * ease(fed ? 5 : 9);
        const far = reach(i), y = g.off || g.last ? g.eye.y : glasses[i + 1].eye.y;
        g.beam.to.value.set(g.foot.x + Math.sin(g.at) * far, y, g.foot.z + Math.cos(g.at) * far);
        g.beam.update();
        g.halo.power = 0.28 * g.shine.value;
        g.spot.at.copy(g.beam.to.value);
        g.spot.power = g.off && far < FAR ? g.beam.power.value * 0.9 : 0;
        if (fed && g.last && !g.off && still && p.step < Step.Lit) {
          step(Step.Lit);
          sounds.play('puzzle.solved', { at: hero.pos });
          glasses.forEach((o) => sparks.burst(o.eye, t, 16, 1.2));
          talk.call(umber, LINES.lit);
        }
        fed = fed && !g.off && still;
      });

      umber.hail = p.step === Step.Unasked || p.step === Step.Lit;
      umber.flame += ((p.step === Step.Done ? 1 : 0) - umber.flame) * ease(2.5);
      umber.speaking = talk.with === umber;
      umber.update(dt, t, hero.pos);

      const fighting = fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep), next = glasses.find((g) => g.off);
      const to = talk.with || fighting ? null : p.step === Step.Lit ? umber.pos : p.step === Step.Asked && next ? next.foot : null;
      sparks.lead(hero.pos, to, dt, t);
      parts.update(dt);
      glow.update();
    },
    dispose() { umber.dispose(); parts.dispose(); glow.dispose(); first.dispose(); glasses.forEach((g) => g.beam.dispose()); },
  };
}
