import * as THREE from 'three';
import { read, write } from '../game/save';
import { EMOTES, type Emote, Gestures } from '../hero/gestures';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import type { Talk } from '../ui/talk';
import { Chat } from './chat';
import { choose, type Pick } from './choose';
import { Haunts } from './haunts';
import { about, type Facts, type Topic, Writer } from './lines';
import { Plates } from './plates';

export type { Emote } from '../hero/gestures';
export type { Facts, Topic } from './lines';

/** Anyone who can be met: an adventurer the game plays, and one day perhaps a friend. */
export interface Person {
  id: string;
  name: string;
  /** Where they stand, in the map being played. Kept by whoever moves them. */
  pos: THREE.Vector3;
  level?: number;
  /** Head height in metres, 1.9 like the hero unless given. */
  tall?: number;
  /** Played by the game. Shows the small lantern by the name; false only for real people. */
  adventurer: boolean;
  /** Out of sight for now: no name, no voice. */
  gone?: boolean;
  /** Not known by name yet: nothing over their head and no word about them until they are spoken to. */
  nameless?: boolean;
  /** Known facts for their lines, such as { chests: 12, next: 'Bellfrost' }. */
  facts?: Facts;
  /** Shows an emote with the body. */
  perform?(e: Emote): void;
}

/** One line of the menu that opens on someone. */
export interface Offer { id: string; label: string; when?(p: Person): boolean; run(p: Person): void }

/** Something said or shown. `to`: whoever it was meant for, when that is clear. */
export interface Word { from: Person; to: Person | null; text?: string; topic?: Topic; emote?: Emote }

const REACH = 2.6, EARSHOT = 22; // metres: to open someone's menu, and to hear them
/** What nobody misses when others are talking. */
const SMALL: ReadonlySet<Topic> = new Set<Topic>(['idle', 'weather', 'town', 'fight', 'won', 'loot']);
const LABEL: Record<Emote, string> = { wave: 'Wave', cheer: 'Cheer', bow: 'Bow', laugh: 'Laugh', point: 'Point', thanks: 'Thank', dance: 'Dance', sit: 'Sit' };
const SHOWN: Record<Emote, string> = { wave: 'waves', cheer: 'cheers', bow: 'bows', laugh: 'laughs', point: 'points the way', thanks: 'says thanks', dance: 'dances', sit: 'sits down' };
const YOU: Record<Emote, string> = { wave: 'You wave', cheer: 'You cheer', bow: 'You bow', laugh: 'You laugh', point: 'You point', thanks: 'You say thanks', dance: 'You dance', sit: 'You sit down' };
const BACK: Partial<Record<Emote, Topic>> = { wave: 'waved', thanks: 'thanked' }; // what an emote is answered with in words
const ECHO: Partial<Record<Emote, Emote>> = { wave: 'wave', cheer: 'cheer', bow: 'bow', laugh: 'laugh', dance: 'dance', thanks: 'bow' }; // and with the body

const STEPS = [(o: object) => ({ met: false, ...o, version: 1 })];

/**
 * Meeting others: names, speech, a small chat, emotes and the menu that opens on someone.
 * Bots, parties and shops use it through `social` below; how is in docs/SOCIAL.md.
 */
export class Social {
  readonly people = new Set<Person>();
  /** The player. */
  you!: Person;
  writer = new Writer();
  /** Places to sit or stand on this map. */
  haunts = new Haunts();
  private hero!: Hero; private camera!: THREE.Camera; private view!: HTMLElement;
  private plates!: Plates; private chat!: Chat; private body!: Gestures;
  private offers: Offer[] = [];
  private heard: { say: ((w: Word) => void)[]; emote: ((w: Word) => void)[]; attend: ((w: { person: Person; on: boolean }) => void)[] } = { say: [], emote: [], attend: [] };
  private spoke = new Map<Person, number>();
  private last = -99;
  private clock = 0;
  private waiting: { at: number; run: () => void }[] = [];
  private asked: Person | null = null;
  private keep = false; private known = false;
  private danger = () => false; // a fight is on: no menu over the heads of those who help
  private task = { at: new THREE.Vector3(), height: 1.9, label: () => (this.asked?.nameless ? 'A traveller' : this.asked?.name ?? ''), run: () => { if (this.asked) this.greet(this.asked); } };

  /** Once, when the game starts. `keep`: remember that the lantern was explained. */
  begin(o: { hero: Hero; camera: THREE.Camera; view: HTMLElement; input: Input; talk?: Talk; keep: boolean }) {
    this.hero = o.hero; this.camera = o.camera; this.view = o.view; this.keep = o.keep;
    this.you = { id: 'you', name: 'You', pos: o.hero.pos, adventurer: false };
    this.known = o.keep && !!(read('social', STEPS) as { met?: boolean } | null)?.met;
    this.plates = new Plates(o.camera, o.view);
    this.plates.add(this.you);
    this.body = new Gestures(o.hero);
    this.chat = new Chat((text) => this.typed(text), (on) => { o.input.reset(); if (on) this.body.stop(); });
    o.input.on('chat', () => this.chat.start());
    o.input.on('emotes', () => this.emotes());
    if (o.talk) this.danger = () => o.talk!.danger?.() ?? false;
    if (o.talk) o.talk.passer = () => { if (this.asked) this.task.at.copy(this.asked.pos); return this.asked ? this.task : undefined; };
  }

  /** Someone came into this map. */
  meet(p: Person) { this.people.add(p); this.plates?.add(p); }
  /** They left it. */
  part(p: Person) { this.people.delete(p); this.plates?.drop(p); this.spoke.delete(p); if (this.asked === p) this.asked = null; }

  on(what: 'say' | 'emote', run: (w: Word) => void): void;
  /** Someone's menu opened (`on`) or closed: they should stand still and face the player. */
  on(what: 'attend', run: (w: { person: Person; on: boolean }) => void): void;
  on(what: 'say' | 'emote' | 'attend', run: never) { this.heard[what].push(run); }

  /**
   * Makes someone say something about a topic, in their own words. Small talk is dropped when others are talking, too far away or just spoken.
   * Returns what was said, or null.
   */
  tell(p: Person, topic: Topic, facts: Facts = {}, to: Person | null = null): string | null {
    if (p.gone || this.far(p) > EARSHOT) return null;
    if (SMALL.has(topic) && (this.clock - (this.spoke.get(p) ?? -99) < 14 || this.clock - this.last < 5)) return null;
    const text = this.writer.line(p.id, topic, { level: p.level, ...p.facts, ...facts });
    if (text) this.say(p, text, to, topic);
    return text;
  }

  /** These exact words, as a bubble and a line in the chat. */
  say(p: Person, text: string, to: Person | null = null, topic?: Topic) {
    this.spoke.set(p, this.clock);
    this.last = this.clock;
    this.plates.say(p, text);
    this.chat.add({ name: p.name, adventurer: p.adventurer, you: p === this.you }, text);
    for (const f of this.heard.say) f({ from: p, to, text, topic });
  }

  /** A plain line in the chat, such as "Wren joined your party". */
  note(text: string) { this.chat.add(null, text); }

  /** Someone shows an emote. */
  emote(p: Person, emote: Emote, to: Person | null = null) {
    if (p === this.you) { if (!this.body.play(emote)) return; } else p.perform?.(emote);
    if (p === this.you || this.far(p) < EARSHOT) this.note(p === this.you ? `${YOU[emote]}${to ? ` to ${to.name}` : ''}.` : `${p.name} ${SHOWN[emote]}.`);
    for (const f of this.heard.emote) f({ from: p, to, emote });
    if (p === this.you) this.answerEmote(emote, to ?? this.nearest(9));
  }

  /** Adds a line to everyone's menu. `when` decides whom it is for. */
  offer(o: Offer) { this.offers = [...this.offers.filter((x) => x.id !== o.id), o]; }

  /** What can be done with someone, as the menu shows it. */
  actions(p: Person): Pick[] {
    return [
      ...this.offers.filter((o) => o.when?.(p) ?? true).map((o) => ({ label: o.label, run: () => o.run(p) })),
      { label: 'Say hello', run: () => { this.say(this.you, `Hello, ${p.name}!`, p); this.reply(p, 'greet'); } },
      { label: 'How are you?', run: () => { this.say(this.you, 'How are you?', p); this.reply(p, 'askedHow'); } },
      { label: 'Wave', run: () => this.emote(this.you, 'wave', p) },
      { label: 'Thank', run: () => this.emote(this.you, 'thanks', p) },
      { label: 'Emotes', run: () => this.emotes(p) },
    ];
  }

  /** Opens someone's menu beside them. */
  greet(p: Person) {
    this.attend(p, true);
    this.met(p);
    choose('person', p.name, this.actions(p), this.beside(p), { gone: () => this.attend(p, false) });
  }

  /** Opens the row of emotes. */
  emotes(to: Person | null = null) {
    choose('emotes', 'Emotes', EMOTES.map((e) => ({ label: LABEL[e], run: () => this.emote(this.you, e, to) })), { x: innerWidth / 2 - 240, y: innerHeight * 0.6 }, { wide: true });
  }

  private attend(person: Person, on: boolean) { for (const f of this.heard.attend) f({ person, on }); }

  private far(p: Person) { return Math.hypot(p.pos.x - this.hero.pos.x, p.pos.z - this.hero.pos.z); }
  private nearest(within: number) { return [...this.people].filter((p) => !p.gone && this.far(p) < within).sort((a, b) => this.far(a) - this.far(b))[0] ?? null; }
  private later(seconds: number, run: () => void) { this.waiting.push({ at: this.clock + seconds, run }); }

  private beside(p: Person) {
    const v = p.pos.clone().setY(p.pos.y + (p.tall ?? 1.9)).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.view.clientWidth + 46, y: ((1 - v.y) / 2) * this.view.clientHeight - 20 };
  }

  /** Answers take a moment, as they would. Only adventurers answer by themselves; a real person writes their own. */
  private reply(p: Person, topic: Topic, wait = 0.7 + this.writer.chance() * 0.7) {
    if (p.adventurer) this.later(wait, () => { if (this.people.has(p)) this.tell(p, topic, {}, this.you); });
  }

  private answerEmote(emote: Emote, p: Person | null) {
    if (!p?.adventurer) return;
    this.met(p);
    const back = ECHO[emote], topic = BACK[emote];
    if (back) this.later(0.5 + this.writer.chance() * 0.5, () => { if (this.people.has(p) && !p.gone) this.emote(p, back, this.you); });
    if (topic) this.reply(p, topic, 1);
  }

  /** The player pressed Enter on a line. */
  private typed(text: string) {
    const e = /^\/(\w+)/.exec(text)?.[1]?.toLowerCase();
    if (e) {
      if ((EMOTES as readonly string[]).includes(e)) this.emote(this.you, e as Emote); else this.note(`Try ${EMOTES.map((x) => `/${x}`).join(' ')}`);
      return;
    }
    const named = [...this.people].find((p) => !p.gone && this.far(p) < EARSHOT && new RegExp(`\\b${p.name}\\b`, 'i').test(text)), to = named ?? this.nearest(12);
    this.say(this.you, text, to);
    if (!to) return;
    this.met(to);
    this.reply(to, about(text), 0.9 + this.writer.chance() * 0.9);
  }

  /** The first time ever, the game says plainly who these people are. */
  private met(p: Person) {
    if (this.known || !p.adventurer || p.nameless) return;
    this.known = true;
    this.note(`${p.name} is one of the game's own adventurers. A small lantern by a name means the game plays them.`);
    if (this.keep) write('social', { version: 1, met: true });
  }

  /** Once a frame, after the camera has moved. `hidden`: a menu that stops the world, the title or a scene is showing. */
  update(dt: number, hidden: boolean) {
    this.clock += dt;
    const due = this.waiting.filter((w) => w.at <= this.clock);
    if (due.length) { this.waiting = this.waiting.filter((w) => w.at > this.clock); for (const w of due) w.run(); }
    this.asked = hidden || this.hero.down || this.danger() ? null : this.nearest(REACH);
    if (!hidden && !this.known) { const p = this.nearest(7); if (p) this.met(p); }
    this.plates.update(dt, this.you, this.asked, hidden);
    this.chat.update(dt, hidden);
  }

  /** Before the hero moves, so that a gesture and a step never fight. */
  move(dt: number) { this.body.update(dt); }
  /** Sits the player on a bench or the ground. */
  sit(on: 'ground' | 'bench') { return this.body.play('sit', on); }
  /** What the player's body is showing now, if anything. */
  get showing() { return this.body.now; }
  /** The player knocks at whatever they stand before. Says whether they could. */
  knock() { return this.body.play('knock'); }
}

export const social = new Social();
