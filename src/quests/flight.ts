import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { TAMSIN, STAND } from '../folk/tamsin';
import { Folk } from '../folk/folk';
import { found } from '../props/found';
import { type Light, PropGlow, Shine } from '../props/glow';
import { block, heightAt, type P2 } from '../world/layout';
import { Parts } from './parts';
import { closest } from './route';
import type { Errand, Here } from './quests';
import { Trail } from './trail';
import { Walker } from './walker';

const ID = 'ship';
enum Step { Unasked, Asked, Ready, Back, Done }
const REST = 0.32; // the trestles' height
const FLAME = new THREE.Color(1.0, 0.52, 0.18);
/** Seconds: giving the flame, flying out, out of sight, flying back. */
const GIVE = 1.8, OUT = 7, AWAY = 3, HOME = 7.5;

// Tamsin is the crew's youngest and does not breathe between sentences.
const LINES = {
  ask: [
    'Ahoy! A flame, a real one! Log it: one flame, very small, hood too big. I know the feeling.',
    'Captain says nobody gets left behind. So we turned back for the last family, and the wind put us down here, and that was that.',
    'The launch still flies! She only wants her fan and her sail.', 'The crew carried them off to mend, and then the sand came. Their footprints are still out there if you bring a light close.',
  ],
  going: ['Two trails: one toward the tall stones, one toward the palms. Bring your light close and the sand will own up.'],
  half: ['One aboard, one to go! There’s still a trail out there. Bring your light close.'],
  fitted: ['One aboard, one to go!', 'That’s everything! Come here, come here!'],
  light: [
    'Fan, check. Sail, check. Captain says a launch always comes home to the one who lit her.',
    'Only, there’s nothing left to light her with. It would take a good bit of you. I wouldn’t ask. I’m not asking. Captain’s not asking either.',
  ],
  off: 'She flies! Log it! She flies!',
  back: [
    'She came back! She came back! Log it, log it!',
    'All of them. Captain turned round for these, and you finished it.',
    'They had a guide in the dust. Maren. There was a seat for her and she gave it up, and walked on toward the glass woods.',
  ],
  thanks: ['Captain’s orders: the fast boots go to whoever got us out. That’s you. Log it.'],
  after: [
    ['Crew of one, passengers three, all accounted for. Captain would like you.'],
    ['They’ve asked to see the launch again, all three, and I said mind the fan, and they minded the fan! Log it!'],
    ['Captain says a lookout never sits down. But I sat down, just for a minute, because everybody’s back. Don’t log that.'],
  ],
  // the boss at the moorings (docs/HARBOURMASTER.md): nobody has to meet it
  moored: ['The Harbourmaster’s still out at the moorings, far west, all six legs of it. It lost a ship to the wind once, so now it won’t let anything leave.', 'Captain says it isn’t wicked. Captain says keep a post between you and that anchor.'],
  freed: ['It put the anchor down! By itself! Captain saluted! I saluted! Log it twice!'],
};

const BOAT = { x: -25.4, z: 7.6, turn: 0.22 };
/** What the launch is missing: where it lies, the footprints that lead there, and where it sits on the launch. */
const MISSING: { name: string; model: string; route: P2[]; fit: [number, number, number]; carry: [up: number, side: number, tilt: number, turn: number]; lie: [number, number, number, number] }[] = [
  { name: 'fan', model: 'fan', route: [[-16.4, 2.0], [-20, 3.8], [-26.4, 4.4], [-33, 1.2], [-41.4, -3.6], [-44.6, -11.4], [-44, -14.4]], fit: [-2.24, 1.02, 0], carry: [1.12, 0, 0, -Math.PI / 2], lie: [0.30, 0, 1.15, 0.6] },
  { name: 'sail', model: 'sail', route: [[-15.8, 2.6], [-20, 5.2], [-28.4, 5.8], [-32.6, 8.6], [-34.6, 11.0]], fit: [0.12, 0.98, 0], carry: [0.55, 0.62, 0.45, 0], lie: [0.24, -1.25, 0, 0.5] },
];
const SEATS: [number, number, number][] = [[-0.95, 0.38, 0], [-0.35, 0.38, 0.12], [0.72, 0.38, 0]];
const LANDED: { by: P2; home: P2; tint: string; shape: 0 | 1 | 2 }[] = [
  { by: [-23.8, 5.6], home: [-18.0, 1.4], tint: '#f0c8a8', shape: 0 }, { by: [-24.6, 5.8], home: [-19.0, 0.4], tint: '#ffd9a0', shape: 2 }, { by: [-23.2, 6.0], home: [-17.2, 2.6], tint: '#c9d2ee', shape: 1 },
];

/** The stranded crew: bring back what the launch is missing, then give it enough of your own flame for one more flight. */
export function oneMoreFlight({ world, hero, fight, log, sparks, talk, pipe, fx, combat }: Here): Errand {
  const p = log.of(ID), parts = new Parts(), glow = new PropGlow(pipe);
  const step = (s: Step) => { p.step = s; log.save(); }, reward = () => hero.stats.set('quest:ship', { more: { moveSpeed: 0.06 } });
  const tamsin = new Folk(TAMSIN, ...STAND);
  world.solid.add(tamsin.root);
  fx.add(glow.mesh);

  const ground = heightAt(BOAT.x, BOAT.z), rest = new THREE.Vector3(BOAT.x, ground + REST, BOAT.z);
  const boat = Parts.group(world.solid, rest.x, rest.y, rest.z, BOAT.turn), blades = Parts.group(boat, ...MISSING[0].fit), canvas = Parts.group(boat, ...MISSING[1].fit), lamp = { value: 0 };
  parts.put(Parts.group(world.solid, BOAT.x, ground, BOAT.z, BOAT.turn), 'trestle', { shadow: false });
  parts.put(boat, 'launch');
  parts.put(blades, 'fan'); parts.put(canvas, 'sail');
  const lantern = Parts.group(boat, 2.18, 1.66, 0);
  parts.put(lantern, 'launch_lamp', { shadow: false }); parts.put(lantern, 'launch_glass', { lit: lamp });
  const along = (d: number): P2 => [BOAT.x + Math.cos(BOAT.turn) * d, BOAT.z - Math.sin(BOAT.turn) * d];
  for (const d of [-1.6, -0.8, 0, 0.8, 1.6]) block(...along(d), 0.62);
  const bow = new THREE.Vector3(), halo = glow.add(Shine.Halo, rest, FLAME, 1.6), pool = glow.add(Shine.Pool, rest, FLAME, 3.4);

  // --- the two missing pieces
  let carried = -1, gone = false;
  const pieces = MISSING.map((m, i) => {
    const [x, z] = m.route[m.route.length - 1], root = Parts.group(world.solid, x, 0, z), trail = new Trail(pipe, m.route), shine: Light = glow.add(Shine.Pool, rest, FLAME, 1.5);
    root.rotation.order = 'YXZ';
    parts.put(root, m.model);
    fx.add(trail.mesh);
    const piece = {
      ...m, root, trail, shine, at: new THREE.Vector3(),
      lay(px: number, pz: number) {
        const [y, rx, rz, ry] = m.lie;
        this.at.set(px, heightAt(px, pz), pz);
        root.position.set(px, this.at.y + y, pz);
        root.rotation.set(rx, ry, rz);
      },
    };
    piece.lay(x, z);
    talk.offer({
      at: piece.at, height: 1.3, reach: 2.2,
      label: () => (p.step > Step.Asked || carried >= 0 || p.found.includes(i) || fight.within('enemy', hero.pos, 6).length ? '' : `Lift the ${m.name}`),
      run() {
        if (p.step === Step.Unasked) step(Step.Asked);
        carried = i;
        hero.stats.set('quest:carry', { more: { moveSpeed: -0.28 } });
        sounds.play('chest.creak', { at: hero.pos, pitch: 3 });
      },
    });
    return piece;
  });
  const drop = () => {
    if (carried < 0) return;
    pieces[carried].lay(hero.pos.x - Math.sin(hero.heading) * 0.5, hero.pos.z - Math.cos(hero.heading) * 0.5);
    sounds.play('break.wood', { at: hero.pos, gain: -8, pitch: -4 });
    carried = -1;
    hero.stats.set('quest:carry');
  };
  // both hands are full: swinging or rolling lets go of it
  fight.on('act', ({ hero: who }) => { if (!gone && who === hero) drop(); });

  // --- the three it brings home
  const saved = LANDED.map((l) => new Walker(parts, world.solid, glow, l.shape, new THREE.Color(l.tint)));
  const face = ([x, z]: P2) => Math.atan2(tamsin.pos.x - x, tamsin.pos.z - z);
  if (p.step >= Step.Back) saved.forEach((w, i) => w.stand(...LANDED[i].home, face(LANDED[i].home), true));
  if (p.step === Step.Done) { tamsin.flame = 1; reward(); }

  let trip = -1, drain = 0; // seconds since the flame was given; -1 while the launch rests
  const far = new THREE.Vector3(30, 15, -26), smooth = (k: number) => k * k * (3 - 2 * k);
  talk.offer({
    at: bow, height: 0.55, reach: 2.6,
    label: () => (p.step === Step.Ready && trip < 0 && !hero.down && !fight.within('enemy', hero.pos, 9).length ? 'Give your flame' : ''),
    run() {
      trip = 0;
      drain = Math.max(0, hero.health.current - hero.health.max * 0.1);
      sounds.play('heal', { at: hero.pos, pitch: -7 });
    },
  });

  talk.add({
    who: tamsin,
    news: () => p.step === Step.Unasked || (p.step === Step.Back && trip < 0),
    begin() {
      if (trip >= 0) return { lines: ['Watch, watch, watch!'] };
      if (p.step === Step.Back) return { lines: LINES.back, then: () => {
        step(Step.Done); reward(); tamsin.cheer();
        hero.health.heal(hero.health.max);
        talk.say(tamsin, LINES.thanks, 'You move a little faster');
      } };
      if (p.step === Step.Unasked) return { lines: LINES.ask, then: () => { if (p.step === Step.Unasked) step(Step.Asked); } };
      return { lines: p.step === Step.Asked ? (p.found.length ? LINES.half : LINES.going) : p.step === Step.Ready ? LINES.light : tamsin.next([found.has('boss/harbour') ? LINES.freed : LINES.moored, ...LINES.after]) };
    },
  });

  const chest = new THREE.Vector3(), seat = new THREE.Vector3();
  let spin = 0, turning = 0, wanted: (typeof pieces)[number] | undefined;
  return {
    folk: [tamsin], parts,
    update(dt, t) {
      // --- carrying
      if (carried >= 0 && hero.down) drop();
      if (carried >= 0) {
        const c = pieces[carried], [up, side, tilt, turn] = c.carry, s = Math.sin(hero.heading), k = Math.cos(hero.heading);
        c.at.copy(hero.pos);
        c.root.position.set(hero.pos.x - s * 0.44 + k * side, hero.pos.y + up + 0.03 * Math.sin(t * 9), hero.pos.z - k * 0.44 - s * side);
        c.root.rotation.set(0, hero.heading + turn, tilt);
        if (Math.hypot(hero.pos.x - BOAT.x, hero.pos.z - BOAT.z) < 3.8) {
          p.found.push(carried); log.save();
          const full = p.found.length === pieces.length;
          combat.dust(rest, 'wood', 6);
          sounds.play('chest.shut', { at: rest }); sounds.play('puzzle.lantern', { at: rest, pitch: full ? 5 : 0 });
          carried = -1;
          hero.stats.set('quest:carry');
          talk.call(tamsin, LINES.fitted[full ? 1 : 0]);
          if (full) step(Step.Ready);
        }
      }
      pieces.forEach((c, i) => {
        const on = p.found.includes(i) || p.step >= Step.Ready, there = p.step === Step.Asked && !on;
        c.root.visible = !on;
        (i ? canvas : blades).visible = on;
        c.trail.update(dt, there && carried !== i);
        c.shine.at.set(c.at.x, c.at.y + 0.08, c.at.z);
        c.shine.power = there && carried !== i ? 0.7 + 0.2 * Math.sin(t * 2.4) : 0;
      });

      // --- the flight
      if (trip >= 0) {
        const was = trip;
        trip += dt;
        if (trip < GIVE) {
          hero.health.hit(Math.min((drain * dt) / GIVE, Math.max(0, hero.health.current - hero.health.max * 0.1)));
          sparks.pour(chest.copy(hero.pos).setY(hero.pos.y + 0.95), bow, dt, t, 90);
        }
        if (was < GIVE && trip >= GIVE) {
          step(Step.Back); // from here on it is done, even if the player leaves before it lands
          sparks.burst(bow, t, 26, 1.4);
          sounds.play('wave', { at: rest, pitch: -6 });
          combat.billow(rest.clone().setY(ground + 0.1), 2.6, 14);
          talk.call(tamsin, LINES.off);
        }
        const out = (trip - GIVE) / OUT, back = (trip - GIVE - OUT - AWAY) / HOME, k = back > 0 ? 1 - Math.min(1, back) : THREE.MathUtils.clamp(out, 0, 1);
        const rise = smooth(Math.min(1, k * 2.4)), go = k < 0.22 ? 0 : ((k - 0.22) / 0.78) ** 2;
        boat.position.set(rest.x + far.x * go, rest.y + 2.4 * rise + far.y * go, rest.z + far.z * go);
        const course = Math.atan2(-far.z, far.x) + (back > 0 ? Math.PI : 0), swing = back > 0 ? smooth(THREE.MathUtils.clamp((k - 0.10) / 0.35, 0, 1)) : smooth(THREE.MathUtils.clamp(k / 0.4, 0, 1));
        boat.rotation.set(0.05 * rise * Math.sin(t * 1.7), BOAT.turn + (course - BOAT.turn) * swing, rise * (0.06 * Math.sin(t * 1.1) + 0.10 * (1 - k) * (back > 0 ? -1 : 1)));
        boat.visible = k < 1;
        if (back > 0) {
          boat.updateMatrixWorld(true);
          saved.forEach((w, i) => {
            if (!w.seen) w.stand(rest.x, rest.z, 0, true);
            w.heading = boat.rotation.y + Math.PI / 2;
            w.pos.copy(seat.set(...SEATS[i]).applyMatrix4(boat.matrixWorld));
          });
          if (back >= 1) {
            trip = -1;
            boat.position.copy(rest); boat.rotation.set(0, BOAT.turn, 0);
            combat.dust(rest, 'stone', 12);
            sounds.play('chest.shut', { at: rest, pitch: -5, gain: 3 });
            saved.forEach((w, i) => { const { by, home } = LANDED[i]; w.stand(...by, w.heading, true); w.walk([[-20, 4.2], home], face(home)); });
          }
        }
      }
      const lit = p.step >= Step.Back ? 1 : trip > 0 ? Math.min(1, trip / GIVE) : 0;
      lamp.value += (2.6 * lit * (0.92 + 0.08 * Math.sin(t * 9)) - lamp.value) * (1 - Math.exp(-6 * dt));
      turning += ((trip >= GIVE ? 16 : lit * 0.9) - turning) * (1 - Math.exp(-1.6 * dt));
      blades.rotation.x = spin += turning * dt;
      boat.updateMatrixWorld(true);
      bow.set(2.18, 1.45, 0).applyMatrix4(boat.matrixWorld);
      halo.at.copy(bow); halo.power = boat.visible ? lamp.value * 0.45 : 0;
      pool.at.set(bow.x, ground + 0.08, bow.z); pool.power = trip < 0 ? lamp.value * 0.25 : 0;
      for (const w of saved) { const aboard = trip >= 0 && w.seen; w.update(dt, t, 1); if (aboard) w.ride(); }

      tamsin.hail = p.step === Step.Unasked || (p.step === Step.Back && trip < 0);
      tamsin.flame += ((p.step === Step.Done ? 1 : 0) - tamsin.flame) * (1 - Math.exp(-2.5 * dt));
      tamsin.speaking = talk.with === tamsin;
      tamsin.update(dt, t, hero.pos);

      // the light keeps to the footprints on the way out
      wanted = closest(hero.pos, pieces.filter((_, i) => !p.found.includes(i)), (c) => c.at, wanted);
      const fighting = fight.within('enemy', hero.pos, 9).some((f) => !(f as { asleep?: boolean }).asleep);
      const to = talk.with || fighting || trip >= 0 ? null : carried >= 0 || p.step === Step.Ready ? rest : p.step === Step.Asked && wanted ? wanted.at : p.step === Step.Back ? tamsin.pos : null;
      sparks.lead(hero.pos, to, dt, t, wanted?.route);
      parts.update(dt);
      glow.update();
    },
    dispose() {
      gone = true;
      hero.stats.set('quest:carry');
      tamsin.dispose(); parts.dispose(); glow.dispose(); pieces.forEach((c) => c.trail.dispose());
    },
  };
}
