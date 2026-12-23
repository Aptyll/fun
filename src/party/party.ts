import type * as THREE from 'three';
import type { ClassId } from '../classes/who';

// Who travels with the player. This file only keeps the rules; what is on screen is in frames.ts and ask.ts, and the adventurers themselves are in
// src/adventurers/. A member is anything that fits `Member`, so a real player at another computer could take a place later. How it all fits: docs/PARTY.md

/** Why someone says no, or yes, or goes. The player should always be able to guess it. */
export type Reason = 'level' | 'busy' | 'tired' | 'mood' | 'alone' | 'full' | 'dismissed';
export interface Answer { yes: boolean; reason: Reason }

export interface Member {
  readonly id: string; readonly name: string; readonly level: number; readonly classId: ClassId;
  /** Name of their own picture, public/hud/face-<this>.webp. Left out: that of their class. */ readonly face?: string;
  readonly pos: THREE.Vector3;
  readonly health: number; readonly maxHealth: number;
  /** Fallen, and waiting for a hand. */
  readonly down: boolean;
  /** Whether it would come along. Asking changes nothing, and it does not change its mind from one moment to the next. */
  consider(): Answer;
  /** From now on it follows `leader` and fights at their side. */
  join(leader: Leader): void;
  /** Back to its own life. */
  leave(why: Reason): void;
  /** Someone helped it to its feet. */
  lift(): void;
  /** It asked to come along, and will not again for a long time. */
  refused(how: 'declined' | 'ignored'): void;
}
export interface Leader { readonly pos: THREE.Vector3; readonly down: boolean }

/** How the party is talked about. The people of src/social/ say it in their own words; without them it stays silent. */
export interface Voice {
  tell(who: Member, what: 'join' | 'yes' | 'no' | 'leave', about: { reason?: Reason }): void;
  note(text: string): void;
}

/** Beside the player. */
export const PLACES = 3;
/** Seconds: how long a question waits for the player, how long an invited one thinks, how long the same no stands, and how long it takes to help someone up. */
const WAIT = 20, THINK = 1.1, STANDS = 60, HELP = 2;
const REACH = 1.9; // metres from which a hand can be given

/** What happened, for whoever draws or stores it. */
export type Change = 'ask' | 'asked' | 'members';

export class Party {
  readonly members: Member[] = [];
  /** The one who would like to come along, and the seconds left to answer. */
  asking: { who: Member; left: number } | null = null;
  /** The member being helped up, and how far along that is, 0 to 1. */
  helping: { who: Member; done: number } | null = null;
  voice: Voice = { tell() {}, note() {} };
  private invited: { who: Member; left: number }[] = [];
  private noes = new Map<string, { answer: Answer; left: number }>();
  private heard: ((c: Change) => void)[] = [];

  constructor(private leader: Leader) {}

  watch(f: (c: Change) => void) { this.heard.push(f); }
  private changed(c: Change) { for (const f of this.heard) f(c); }

  has(id: string) { return this.members.some((m) => m.id === id); }
  get full() { return this.members.length >= PLACES; }
  /** Asked already, and still thinking. */
  thinks(id: string) { return this.invited.some((i) => i.who.id === id); }

  // --- they ask

  /** Someone would like to come along. False when nobody is asked now: the party is full, or another question is open. */
  ask(who: Member) {
    if (this.full || this.asking || this.has(who.id) || this.thinks(who.id)) return false;
    this.asking = { who, left: WAIT };
    this.voice.tell(who, 'join', {});
    this.changed('ask');
    return true;
  }

  /** The player's answer. */
  answer(yes: boolean) {
    const a = this.asking;
    if (!a) return;
    this.asking = null;
    if (yes) this.take(a.who, true); else a.who.refused('declined');
    this.changed('asked');
  }

  // --- the player asks

  /** Asks someone along. They think for a moment, then answer for themselves. */
  invite(who: Member) {
    if (this.has(who.id) || this.thinks(who.id)) return;
    if (this.asking?.who.id === who.id) { this.answer(true); return; } // both want it
    this.invited.push({ who, left: THINK });
  }

  private settle(who: Member) {
    if (this.has(who.id)) return;
    if (this.asking?.who.id === who.id) { this.answer(true); return; }
    const before = this.noes.get(who.id), a: Answer = this.full ? { yes: false, reason: 'full' } : before?.answer ?? who.consider();
    if (a.yes) { this.voice.tell(who, 'yes', { reason: a.reason }); this.take(who); return; }
    this.voice.tell(who, 'no', { reason: a.reason });
    if (a.reason !== 'full' && !before) this.noes.set(who.id, { answer: a, left: STANDS });
  }

  private take(who: Member, asked = false) {
    if (this.full || this.has(who.id)) return;
    this.noes.delete(who.id);
    if (asked) this.voice.tell(who, 'yes', {});
    this.members.push(who);
    who.join(this.leader);
    this.voice.note(`${who.name} joined your party.`);
    if (this.full && this.asking) { const { who: late } = this.asking; this.asking = null; late.refused('ignored'); this.changed('asked'); } // the last place went to someone else
    this.changed('members');
  }

  // --- parting

  /** The player sends someone off. */
  dismiss(who: Member) { if (this.drop(who)) { who.leave('dismissed'); this.part(who, 'dismissed'); } }
  /** A member goes of their own accord, and already knows. */
  left(who: Member, reason: Reason) { if (this.drop(who)) this.part(who, reason); }

  private drop(who: Member) {
    const i = this.members.findIndex((m) => m.id === who.id);
    if (i < 0) return false;
    this.members.splice(i, 1);
    if (this.helping?.who.id === who.id) this.helping = null;
    return true;
  }
  private part(who: Member, reason: Reason) {
    this.voice.tell(who, 'leave', { reason });
    this.voice.note(`${who.name} left your party.`);
    this.changed('members');
  }

  // --- coming back to the game

  /** Those who were with the player last time take their places again, without a word. */
  gather(all: Member[]) {
    const before = this.members.length;
    for (const m of all) if (!this.full && !this.has(m.id)) { this.members.push(m); m.join(this.leader); }
    if (this.members.length > before) this.changed('members'); // with nobody there is nothing to store
  }

  /** `dt` is game time, so nothing runs out behind a menu. */
  update(dt: number) {
    if (this.asking && (this.asking.left -= dt) <= 0) { const { who } = this.asking; this.asking = null; who.refused('ignored'); this.changed('asked'); }
    for (const i of this.invited) i.left -= dt;
    while (this.invited[0]?.left <= 0) this.settle(this.invited.shift()!.who);
    for (const [id, n] of this.noes) if ((n.left -= dt) <= 0) this.noes.delete(id);
    this.help(dt);
  }

  /** Standing by someone who fell helps them up. Walking off gives it up. */
  private help(dt: number) {
    const { pos, down } = this.leader, far = (m: Member) => Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z);
    let who: Member | null = null;
    if (!down) for (const m of this.members) if (m.down && far(m) < REACH && (!who || far(m) < far(who))) who = m;
    if (!who) { this.helping = null; return; }
    if (this.helping?.who !== who) this.helping = { who, done: 0 };
    this.helping.done += dt / HELP;
    if (this.helping.done >= 1) { this.helping = null; who.lift(); }
  }
}
