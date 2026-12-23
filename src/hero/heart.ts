import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { roleOf } from '../classes/classes';
import type { Combat, Fighter } from '../game/combat';
import { ATTACKS, closes } from './attacks';
import type { HeartId } from './choices';
import type { HeartSigns } from './heartfx';
import { TONE } from './tones';
import type { Hero } from './hero';
import type { Move } from './moves';

/** Every number of the Heart. Damage is a share of the hero's plain blow unless noted, ranges are metres, times are seconds. */
export const HEART_PLAY = {
  overflow: { damage: 2.5 /* times the ability's own */, reach: 0.5 },
  rooted: { after: 0.6 },
  momentum: { after: 1.2, pace: 3, damage: 2.2 /* times the attack's own */ },
  thick: { foes: 3, range: 5, energy: 12 },
  /** Share of full health for each missing point of energy. */
  need: { health: 0.003 },
  payback: { share: 0.6, blows: 3, within: 3 },
  notyet: { health: 0.15, grace: 1, damage: 1.5, range: 3.6, push: 9, rest: 8 },
  blaze: { answers: 3, within: 8, wait: 20 },
  shared: { mend: 0.05, range: 9 },
  brink: { below: 0.35 },
};

/** What the hero's Heart does: the passives, for every class. It listens to the fight; the hero asks it when a move costs energy and when a blow would interrupt. */
export class Heart {
  private time = 0;
  private free = false; // rhythm: the next ability costs nothing
  private escaped = false; // closecall: this dodge has brought its energy
  private huge: string | null = null; private wide = false; // overflow: the ability it went into, and whether its reach is still on
  private still = 0; private run = 0; private heavy: 'no' | 'ready' | 'now' = 'no'; // rooted, momentum
  private wound = 0; private each = 0; private woundUntil = 0; // payback
  private spent = false; private graceUntil = -1; private burst = false; private fought = -99; // notyet
  private near: Fighter[] = []; // in the thick: those that feed him, none while there are too few
  private answers: number[] = []; private blazed = -99;

  constructor(private hero: Hero, private combat: Combat) {
    const P = HEART_PLAY;
    combat.on('act', ({ hero: by, move }) => {
      if (by !== hero) return;
      this.escaped = false;
      if (move !== this.huge) this.narrow();
      this.heavy = this.heavy === 'ready' && this.has('heart.momentum') && !roleOf(move) && move !== 'hit' && move !== 'fall' ? 'now' : this.heavy === 'now' ? 'no' : this.heavy;
      if (this.heavy === 'now') this.run = 0;
    });
    combat.on('swing', ({ hero: by, move, at }) => { // the ring shows how far it really reaches
      if (by === hero && move === this.huge && this.wide && ['around', 'arrive', 'call'].includes(roleOf(move)!)) combat.fx.nova(at.clone(), ATTACKS[move as Move]!.reach * hero.stats.now.reach);
    });
    combat.on('before', ({ target, blow }) => {
      if (target === hero) this.spare(blow);
      else if (blow.from === hero && !blow.echo) {
        if (this.huge === blow.kind) { blow.damage *= P.overflow.damage; blow.power = Math.max(1.8, blow.power ?? 1); }
        if (this.heavy === 'now' && !roleOf(blow.kind)) { blow.damage *= P.momentum.damage; blow.power = Math.max(1.6, blow.power ?? 1); blow.push = (blow.push ?? 0) * 1.6; }
      }
    });
    combat.on('hit', (h) => {
      if (h.target === hero) {
        this.fought = this.time;
        if (h.lost > 0 && this.has('heart.payback')) { this.wound += h.lost * P.payback.share; this.each = this.wound / P.payback.blows; this.woundUntil = this.time + P.payback.within; }
        return;
      }
      if (h.from !== hero || h.target.side !== 'enemy') return;
      this.fought = this.time;
      if (h.echo) return;
      if (this.has('heart.rhythm') && !this.free && closes(h.kind)) { this.free = true; this.glow(18); sounds.play('puzzle.lantern', { pitch: 4, gain: -9 }); }
      if (this.wound > 0 && !hero.down) { const n = Math.min(this.wound, this.each); this.wound -= n; hero.health.heal(n); this.glow(6); }
    });
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || hero.doing !== 'roll' || this.escaped || (blow.power ?? 1) < 0.5 || !this.has('heart.closecall')) return; // standing mist does not count as a blow
      this.escaped = true;
      hero.energy.fill();
      const { pos } = hero, chest = new THREE.Vector3(pos.x, pos.y + 1, pos.z); // nothing stays, so the moment itself is clear: fire runs back into him
      for (let i = 0; i < 5; i++) { const a = i * 1.257; combat.fx.stream(new THREE.Vector3(pos.x + Math.sin(a) * 2.2, pos.y + 0.3, pos.z + Math.cos(a) * 2.2), chest, TONE.fire); }
      combat.fx.ripple(pos, 1.6, TONE.fire);
      sounds.play('puzzle.lantern', { pitch: 9, gain: -5 });
    });
    combat.on('revive', () => this.clear());
  }

  has(id: HeartId) { return this.hero.touches.chosen.has(id); }

  private glow(count: number) { const { pos } = this.hero; this.combat.fx.embers(new THREE.Vector3(pos.x, pos.y + 1, pos.z), count, { spread: 0.5, speed: 1.6, light: 1.8 }); }

  /** An ability may be used although there is too little energy for it. */
  affords(move: Move) { return (this.free && this.has('heart.rhythm')) || (this.has('heart.need') && this.hero.health.ratio > this.price(move) + 0.01); }
  /** Share of full health an ability takes in place of the energy that is missing. */
  private price(move: Move) { const { energy } = this.hero; return Math.max(0, energy.cost(move) - energy.current) * HEART_PLAY.need.health; }

  /** Asked as an ability begins, before its energy is taken. True when it costs none. */
  begin(move: Move) {
    const { hero } = this, { energy, health } = hero;
    if (this.huge === move) { this.narrow(); this.huge = null; }
    if (!energy.cost(move)) return false;
    if (this.free && this.has('heart.rhythm')) { this.free = false; return true; }
    this.free = false;
    if (this.has('heart.overflow') && energy.current >= energy.max - 0.5) {
      energy.current = 0;
      this.huge = move; this.wide = true;
      hero.stats.set('heart.overflow', { more: { reach: HEART_PLAY.overflow.reach } });
      this.glow(36);
      sounds.play('puzzle.lantern', { pitch: -5, gain: -3 });
      return true;
    }
    if (this.has('heart.need')) health.current = Math.max(1, health.current - this.price(move) * health.max);
    return false;
  }
  private narrow() { if (this.wide) { this.wide = false; this.hero.stats.set('heart.overflow'); } }

  /** What to show on the hero. Full energy and a firm stand are the usual state of someone resting, so those two show in a fight only. */
  get signs(): HeartSigns {
    const { energy } = this.hero, fight = this.time - this.fought < 6;
    return {
      rhythm: this.free && this.has('heart.rhythm'), momentum: this.heavy !== 'no' && this.has('heart.momentum'), rooted: fight && this.steady, thick: this.near,
      overflow: this.has('heart.overflow') && (this.wide || (fight && energy.current >= energy.max - 0.5)),
    };
  }

  /** Blows hurt but do not interrupt. */
  get steady() { return this.still >= HEART_PLAY.rooted.after && this.has('heart.rooted'); }
  /** Plain attacks set off touches. */
  get brink() { return this.has('heart.brink') && this.hero.health.ratio < HEART_PLAY.brink.below; }

  /** Keeps the hero up once: the blow that would end it takes all but a little. */
  private spare(blow: { damage: number; push?: number }) {
    const { hero, time } = this;
    if (!this.has('heart.notyet') || blow.damage <= 0) return;
    if (time < this.graceUntil) { blow.damage = 0; return; }
    if (this.spent || (blow.damage * 100) / (100 + hero.armour) < hero.health.current) return;
    this.spent = this.burst = true; // the burst comes on the next update, once this blow is done with
    this.graceUntil = time + HEART_PLAY.notyet.grace;
    blow.damage = 0;
    hero.health.current = Math.max(1, Math.min(hero.health.current, hero.health.max * HEART_PLAY.notyet.health));
  }

  /** An ability set something off: once for each use, however many it reached. */
  answered() {
    const { hero, combat, time } = this, { blaze, shared } = HEART_PLAY;
    if (this.has('heart.shared')) for (const f of combat.within('hero', hero.pos, shared.range)) f.health.heal(f.health.max * shared.mend);
    if (!this.has('heart.blaze') || time - this.blazed < blaze.wait) return;
    this.answers = [...this.answers.filter((at) => time - at < blaze.within), time];
    if (this.answers.length < blaze.answers) return;
    this.answers = []; this.blazed = time;
    for (const { move, role } of hero.forms.list) if (role !== 'dodge') hero.renew(move);
    this.glow(60);
    combat.fx.nova(hero.pos.clone(), 2.4);
    sounds.play('puzzle.solved', { gain: -5 });
  }

  update(dt: number) {
    const { hero, combat } = this, P = HEART_PLAY, now = (this.time += dt), v = Math.hypot(hero.vel.x, hero.vel.z);
    if (this.huge && hero.doing !== this.huge) this.narrow(); // what is under way keeps its damage, the next blow its plain reach
    this.still = v < 0.3 && hero.doing !== 'roll' && hero.doing !== 'leap' ? this.still + dt : 0;
    if (v > P.momentum.pace) this.run += dt; else if (!hero.doing) this.run = Math.max(0, this.run - dt * 3); // a turn on the heel does not end it
    if (this.heavy === 'no' && this.run >= P.momentum.after && this.has('heart.momentum')) { this.heavy = 'ready'; this.glow(14); }
    this.near = this.has('heart.thick') ? combat.within('enemy', hero.pos, P.thick.range).filter((f) => !(f as Fighter & { asleep?: boolean }).asleep) : [];
    if (this.near.length < P.thick.foes) this.near = [];
    else hero.energy.gain(P.thick.energy * dt);
    if (now > this.woundUntil) this.wound = 0;
    if (this.spent && now - this.fought > P.notyet.rest) this.spent = false; // the fight is over
    if (this.burst) {
      this.burst = false;
      combat.fx.nova(hero.pos.clone(), P.notyet.range);
      combat.linger(0.5);
      sounds.play('break.arcane', { pitch: -5 });
      for (const f of combat.within('enemy', hero.pos, P.notyet.range)) combat.strike(f, { from: hero, kind: 'notyet', echo: true, damage: hero.stats.now.damage * P.notyet.damage, push: P.notyet.push, power: 1.6 });
    }
  }

  /** Forgets what is under way, for travel and after a fall. */
  clear() {
    this.narrow();
    this.free = this.escaped = this.spent = this.burst = false; this.huge = null; this.heavy = 'no';
    this.still = this.run = this.wound = 0; this.graceUntil = this.blazed = this.fought = -99; this.answers = []; this.near = [];
  }
}
