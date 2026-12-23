import * as THREE from 'three';
import { mixer } from '../audio/mixer';
import { U } from '../render/material';
import { additive } from '../world/fx';
import { copies, roaming } from '../world/cards';
import { heightAt } from '../world/layout';
import { folkOf, type Neighbour, place } from '../villagers/hearthwick';
import { thing } from '../villagers/things';
import { Villager } from '../villagers/villager';
import { drop, Flame, Streams } from './lights';
import { DOUBT, GAZE, hold, LIFT } from './poses';
import type { Script, Shot } from './stage';
import { ramp, swell } from './track';

// Hearthwick's lamp is lit again and its people come home. The village itself follows its own table (CUES in src/maps/town/plan.ts). This is the
// camera, the hero, and three people. One feeling at a time: hope, then nothing at all, then one small answer.

const FIRE = new THREE.Color(1.0, 0.46, 0.15), EMBER = new THREE.Color(1.0, 0.5, 0.13);

// Seconds
const HELD = [1.4, 2.8], GIVE = 5.4, SIGNS = 9.6, GLASS = 6, FOXES = 12.9, SILENCE = 16, DOUBTS = 17.8, LANTERN = 21, NEAR = 27, POSY = 28.4, SEARCH = 32.6, TABLE = 35.2, CORIN = 37, SEEN = 39.6, DUCK = 41, MEET = 42, HELP = 45.4, HOLD = 46.6, NELL = 51.4, WIDE = 55;

/** Where the hero lights the lamp, and where they stand to watch the road. */
const STAND = { x: 0.35, z: 3.1 }, WATCH = { x: -1.0, z: 5.3 }, ASIDE = { x: -3.5, z: 2.7 };
/** Where Posy stops, and where her father comes in and stops. */
const STOP = { x: 0.9, z: 7.9 }, GATE = { x: 7.6, z: -12 }, HALT = { x: 5.4, z: -5.6 };
/** Where Nell stands once they come: near enough to see, and out of their way. */
const NEIGHBOUR = { x: 5.0, z: 7.85 };
/** Who sits down at the long table, and at which of its twenty places. There is always one free among them: somebody is still missing. */
const TABLED: [Neighbour, number][] = [['hale', 3], ['orla', 5], ['thistle', 9], ['pim', 12], ['linden', 13], ['moss', 15]];

/** The people on the rope: each a lantern in the dark, some metres behind the one before. */
const LINE = 13, GAP = 1.55, PACE = 1.15;

/** Lanterns far away in the mist: a warm point, and the air glowing around it. */
function lanterns(pipe: Parameters<Script>[0]['pipe'], n: number) {
  const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), g = copies(new THREE.PlaneGeometry(1, 1), {});
  g.setAttribute('aAt', at); g.instanceCount = n;
  const mesh = roaming(g, additive(pipe,
    /* glsl */ `attribute vec4 aAt; varying vec2 vQ; varying float vP; void main(){ vQ=position.xy*2.0; vP=aAt.w; vec4 v=viewMatrix*vec4(aAt.xyz,1.); v.xy+=position.xy*4.6*step(0.001,aAt.w); v.xyz-=normalize(v.xyz)*0.3; gl_Position=projectionMatrix*v; }`,
    /* glsl */ `varying vec2 vQ; varying float vP; void main(){ float r=length(vQ); gl_FragColor=vec4((vec3(1.0,0.47,0.14)*(pow(max(0.0,1.0-r),3.0)*0.55+exp(-r*r*60.0)*1.1)+vec3(1.0,0.82,0.5)*exp(-r*r*420.0)*5.0)*vP*(0.93+0.07*sin(uTime*7.0+vP*40.0)),1.0); }`));
  return { mesh, set(i: number, x: number, y: number, z: number, p: number) { at.setXYZW(i, x, y, z, p); at.needsUpdate = true; } };
}

export const homecoming: Script = ({ world, hero, pipe, fx, scene, company }) => {
  const village = world.village!, { cues, lamp } = village, flame = new Flame(pipe), streams = new Streams(pipe), line = lanterns(pipe, LINE), hand = new THREE.Vector3(), steer = new THREE.Vector3(), glows = pipe.glows;
  const folk = folkOf(world), posy = folk.cast('posy'), corin = folk.cast('corin'), nell = folk.cast('nell'), guests = TABLED.map(([who]) => folk.cast(who)), cast = [posy, corin, nell, ...guests];
  posy.place(0, 29, Math.PI); corin.place(GATE.x, GATE.z, 0); nell.work(); nell.be('stand'); nell.place(6.2, 5.4, -1.9);
  const road = new THREE.Vector3(0, 1.4, 28);
  const duck = new THREE.Group();
  void thing('duck').then((d) => duck.add(d));
  posy.carry(duck, 'under');
  const seat = (v: Villager, at: { x: number; z: number; heading: number }) => { v.place(at.x, at.z, at.heading); v.work(); v.be('sit', 0.46); };
  /** Everyone at the table, where their own evening takes over. Supper is late, but it is supper. */
  const supper = () => {
    corin.release(); posy.release();
    for (const [who, at] of [[corin, place(1, 7)], [posy, place(1, 8)], [nell, place(0, 6)], ...guests.map((v, i) => [v, place(1, TABLED[i][1])] as const)] as const) { seat(who, at); who.visible = true; who.mood('glad'); who.lookAt(); }
    posy.drop(duck); corin.drop(duck);
  };
  const leaves = scene.getObjectByName('falling leaves');
  let told = 0;
  /** Runs once, the first time the scene passes `t`. */
  const marks: [number, () => void][] = [
    [LANTERN + 1.6, () => { nell.lookAt(road); nell.turnTowards(road); }],
    [LANTERN + 4, () => { posy.visible = true; posy.place(0.7, 26, Math.PI); posy.mood('glad'); posy.work('underarm'); posy.walkTo(STOP.x, STOP.z, { run: true, heading: 2.6 }); }],
    [SEARCH - 0.9, () => posy.lookAt(new THREE.Vector3(-5, 1.2, -3))],
    [SEARCH + 0.7, () => { posy.mood('worried'); posy.lookAt(new THREE.Vector3(4, 1.2, -4)); }],
    [TABLE, () => { hero.place(hero.pos.x, hero.pos.z, Math.atan2(STOP.x - hero.pos.x, STOP.z - hero.pos.z)); nell.place(NEIGHBOUR.x, NEIGHBOUR.z, -1.6); nell.lookAt(posy); }],
    [TABLE, () => guests.forEach((v, i) => { seat(v, place(1, TABLED[i][1])); v.visible = true; v.mood('glad'); if (i % 2) v.lookAt(lamp); })],
    [WIDE, () => supper()],
    [TABLE + 0.5, () => { posy.mood('sad'); posy.lookAt(); posy.turnTo(-0.75); }], // back to the road, in case he is among those who still come
    [CORIN - 1.6, () => { corin.visible = true; corin.place(GATE.x, GATE.z, -0.3); corin.walkTo(HALT.x, HALT.z); corin.mood('worried'); }],
    [SEEN, () => { corin.stop(); corin.mood('surprised'); corin.lookAt(posy); }],
    [SEEN + 0.7, () => { posy.lookAt(corin); posy.turnTowards(corin.pos); }],
    [DUCK, () => { posy.mood('glad'); posy.work('offer'); posy.carry(duck, 'both'); }],
    [MEET, () => { const to = 1.15, d = Math.hypot(HALT.x - STOP.x, HALT.z - STOP.z); corin.walkTo(STOP.x + ((HALT.x - STOP.x) / d) * to, STOP.z + ((HALT.z - STOP.z) / d) * to, { run: true, via: [{ x: 4.9, z: -0.6 }] }); }],
    [HELP, () => { corin.gesture('take'); }],
    [HELP + 0.9, () => { posy.drop(duck); posy.work(); corin.carry(duck, 'both'); corin.work('offer'); }],
    // he goes down on one knee, and she closes the last step herself
    [HOLD - 0.2, () => { corin.be('kneel'); corin.mood('glad'); posy.mood('glad'); }],
    [HOLD + 0.8, () => { const near = Villager.closeness(corin, posy), d = Math.hypot(posy.pos.x - corin.pos.x, posy.pos.z - corin.pos.z); posy.walkTo(corin.pos.x + ((posy.pos.x - corin.pos.x) / d) * near, corin.pos.z + ((posy.pos.z - corin.pos.z) / d) * near, { run: true }); }],
    [HOLD + 1.35, () => { corin.work(); corin.embrace(posy); }],
    [NELL - 0.5, () => { nell.turnTo(Math.atan2(-nell.pos.x, 24)); nell.lookAt(road); }],
    
  ];
  marks.sort((a, b) => a[0] - b[0]);
  for (const v of cast) void v.arrive();
  for (const v of [posy, corin, ...guests]) v.visible = false;
  nell.lookAt(lamp);
  fx.add(flame.mesh, streams.mesh, line.mesh);
  hero.place(STAND.x, STAND.z, Math.atan2(lamp.x - STAND.x, lamp.z - STAND.z));
  company(false, true);
  pipe.glows = []; // the portal and whatever else shines: only one light at a time
  U.uThin.value = 0.35;
  U.uEyes.value.w = 1;
  hero.weapon.visible = false; // a hand with a flame and an empty one
  village.at(0);
  const wide = { x: 0, y: 1.6, z: -4.6, zoom: 1.72, pitch: 38, yaw: 0 };
  const see = (t: number, x: number, y: number, z: number, zoom: number, pitch: number, yaw = 0, cut = false, more: Pick<Shot, 'soft' | 'dim' | 'key'> = {}) => ({ t, cut, ...more, v: { x, y, z, zoom, pitch, yaw } });
  return {
    length: cues.end, home: [cues.end - 2.2, cues.end - 0.1], steer,
    lines: [{ t: NELL, for: 3.2, text: '“Look at that. You can see us from the road again.”' }],
    shots: [
      { t: 0, v: wide }, { t: 2.2, v: { ...wide, zoom: 1.66 } },
      see(2.3, STAND.x, 1.4, STAND.z - 0.2, 0.17, 7, 122, true), see(GLASS - 0.1, STAND.x, 1.5, STAND.z - 0.2, 0.158, 5, 116),
      see(GLASS, 0, 4.1, 0.6, 0.38, -8, 16, true, { dim: 0.75 }), see(SIGNS - 1.1, 0, 4.4, 0.6, 0.4, -8, 12, false, { dim: 0.55 }),
      see(SIGNS - 1, -0.9, 3.9, -8.5, 1.62, 24, 0, true), see(FOXES - 0.1, -0.9, 4.1, -8.8, 1.58, 24),
      // the third sign has a picture to itself: two foxes, and nobody knows them yet
      see(FOXES, -11.2, 3.7, 13, 0.55, 25, 131, true), see(SILENCE - 0.1, -11.4, 3.8, 13.2, 0.51, 24, 130),
      // the road, the hero's back, and nobody. The lantern comes in the very same picture
      see(SILENCE, 0.3, 1.7, 10, 0.44, 6, 171, true), see(NEAR - 0.1, 0.3, 1.75, 11, 0.42, 6, 171),
      see(NEAR, 0.2, 1.3, 19.5, 0.46, 7, 183, true), see(POSY - 0.1, 0.3, 1.2, 17.5, 0.44, 7, 184),
      see(POSY, STOP.x, 0.95, STOP.z + 0.6, 0.205, 5, 176, true), see(SEARCH - 0.4, STOP.x, 1.0, STOP.z, 0.18, 4, 173), see(TABLE - 0.1, STOP.x, 1.08, STOP.z, 0.142, 3, 172),
      see(TABLE, -0.4, 1.0, 3.9, 0.47, 12, 3, true), see(CORIN - 0.1, -0.5, 1.0, 3.6, 0.46, 12, 2),
      // her face, and behind her, before she knows, somebody comes round the corner
      see(CORIN, STOP.x + 0.45, 1.08, STOP.z - 0.4, 0.165, 2, 334, true, { soft: 0.8 }), see(SEEN - 0.1, STOP.x + 0.42, 1.1, STOP.z - 0.4, 0.158, 2, 334, false, { soft: 0.8 }),
      see(SEEN, HALT.x, 1.45, HALT.z, 0.2, 3, -20, true), see(DUCK - 0.1, HALT.x, 1.5, HALT.z, 0.185, 3, -18),
      see(DUCK, STOP.x + 0.2, 0.85, STOP.z - 0.1, 0.17, 3, 162, true), see(MEET + 0.6, STOP.x + 0.2, 0.85, STOP.z - 0.1, 0.165, 3, 162),
      see(MEET + 0.7, STOP.x + 0.55, 1.0, STOP.z - 0.9, 0.26, 7, 14, true), see(HOLD - 0.1, STOP.x + 0.4, 0.95, STOP.z - 0.7, 0.24, 7, 12),
      // her face, their own home behind them, and nothing else moves for as long as it takes. He stays on the right, as when he came running
      see(HOLD, STOP.x + 0.1, 1.0, STOP.z - 0.8, 0.15, 9, 113, true, { soft: 0.5 }), see(NELL - 0.1, STOP.x + 0.1, 0.95, STOP.z - 0.8, 0.135, 8, 106, false, { soft: 0.5 }),
      see(NELL, NEIGHBOUR.x - 0.35, 1.25, NEIGHBOUR.z, 0.165, 1, -16, true, { soft: 0.6 }), see(WIDE - 0.1, NEIGHBOUR.x - 0.35, 1.25, NEIGHBOUR.z, 0.155, 1, -16, false, { soft: 0.6 }),
      { t: WIDE, cut: true, v: { ...wide, zoom: 1.66 } }, { t: cues.end - 2, v: { ...wide, zoom: 1.74 } },
    ],
    cues: [[SILENCE - 0.1, () => mixer.duck('ambience', 60, LANTERN - SILENCE)]],
    frame(t, dt, clock) {
      village.at(t);
      if (t >= GLASS && t < SIGNS - 1) U.uMurk.value *= 0.2; // the first flame stands before a dark, clear sky
      if (t >= NEAR && t < POSY) U.uMurk.value *= 0.5; // lights in it, not a white wall
      while (told < marks.length && t >= marks[told][0]) marks[told++][1]();
      nell.speaking = t >= NELL && t < NELL + 2.6;
      for (const v of cast) v.update(dt);
      for (let i = 0; i < LINE; i++) { // on one rope, one behind the other
        const since = t - LANTERN - i * (GAP / PACE) - (i ? 1.6 : 0), z = Math.max(15 + i * 1.1, 29 - Math.max(0, since) * PACE), x = Math.sin(z * 0.35) * 0.3 + (i % 2 ? 0.35 : -0.2);
        line.set(i, x, heightAt(x, z) + 1.05 + 0.04 * Math.sin(clock * 5 + i * 2), z, t < WIDE ? ramp(0, 1.4, since) * (1 - 0.65 * village.wokenAt(x, z)) : 0);
      }
      U.uShade.value = t >= SILENCE && t < NEAR ? 1 : 0;
      if (leaves) leaves.visible = t < SILENCE || t > LANTERN + 3; // nothing at all moves but the mist
      const held = swell(HELD[0], HELD[1], cues.catch - 0.7, cues.catch, t), up = ramp(0.5, 2.3, t), done = ramp(cues.catch + 1.5, cues.catch + 3.2, t);
      hero.staged = (out) => { hold(GAZE, 0.8 * ramp(cues.catch, cues.catch + 2, t) * (1 - ramp(SIGNS, SIGNS + 3, t)))(out); hold(LIFT, up * (1 - done))(out);
        // was it done right? The first lantern comes while the hero looks away, so whoever is watching sees it first
        hold(DOUBT, swell(DOUBTS, DOUBTS + 1.3, LANTERN + 1.1, LANTERN + 1.7, t))(out);
      };
      hero.rig.point('handL', hand, 0, 0.03, 0.03).y += 0.13;
      flame.set(hand, 0.2, 0.85 * held);
      if (t > GIVE && t < cues.catch - 0.2) streams.pour(hand, lamp, dt, clock, 60, 1.2, EMBER, 0.5, 0.06);
      U.uFlame.value.set(hand.x, hand.y + 0.05, hand.z, 0.4);
      U.uFlameCol.value.copy(FIRE).multiplyScalar(1.7 * held);
      // out of sight the hero turns to the road and waits there, and later makes room behind the camera's back
      const to = t < NEAR + 0.1 ? WATCH : ASIDE, dx = to.x - hero.pos.x, dz = to.z - hero.pos.z, far = Math.hypot(dx, dz);
      steer.set(dx, 0, dz).multiplyScalar(t > 10.4 && far > 0.12 ? Math.min(0.5, 0.12 + far * 0.4) / far : 0);
    },
    end(skipped) {
      if (skipped) village.settle(); else village.free();
      if (leaves) leaves.visible = true;
      company(true, true);
      pipe.glows = glows;
      hero.staged = null;
      hero.weapon.visible = true;
      U.uFlameCol.value.setRGB(0, 0, 0);
      U.uThin.value = 1;
      U.uShade.value = 0;
      U.uEyes.value.w = 0;
      if (skipped) { supper(); folk.update(0.001, hero.pos); } // their evening begins before they are given back to it, so nobody jumps up
      for (const who of ['posy', 'corin', 'nell', ...TABLED.map(([who]) => who)] as Neighbour[]) folk.back(who);
      drop(flame.mesh, streams.mesh, line.mesh as THREE.Mesh);
    },
  };
};
