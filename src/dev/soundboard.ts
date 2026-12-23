import '../ui/theme';
import { mixer } from '../audio/mixer';
import { Music } from '../audio/music';
import { sounds, type SoundName } from '../audio/sounds';

// A page for listening: sounds.html. Every sound in the bank is here by itself, and short scenes play them as the game does.

const GROUPS: [string, string, Partial<Record<SoundName, string>>][] = [
  ['Sword', 'The rush of air follows the moving blade, hit or miss.', { 'swing.light': 'First and second attack', 'swing.heavy': 'Leaping third attack', 'swing.spin': 'Spin, two passes', slam: 'Third attack or leap meets the ground', wave: 'Wave of embers' }],
  ['Hits', 'Chosen by what is struck. Heavy and critical play on top.', { 'hit.metal': 'Machines and armour', 'hit.stone': 'Stone creatures', 'hit.leaf': 'Leaf and root creatures', 'hit.wood': 'Crates and barrels', 'hit.clay': 'Pots', 'hit.ember': 'Ember spirits', 'hit.arcane': 'Magic things', 'hit.heavy': 'Extra weight for strong and last blows', 'hit.crit': 'Bright edge on a critical hit' }],
  ['Breaking', 'When something is beaten, or a crate gives way.', { 'break.stone': 'Stone crumbles', 'break.metal': 'Machine falls apart', 'break.wood': 'Crate or barrel', 'break.leaf': 'Leaf creature scatters', 'break.arcane': 'Magic shatters', 'break.pot': 'Clay pot' }],
  ['Hero', 'Felt rather than voiced: there are no cries.', { dodge: 'Dodge begins', land: 'Dodge ends', hurt: 'Hero is hit', fall: 'Hero falls', rise: 'Hero gets up', heal: 'Healing' }],
  ['Footsteps', 'Quiet on purpose. Turn up your volume to judge them.', { 'step.stone': 'Paving', 'step.grass': 'Grass and fallen leaves', 'step.metal': 'Teleporter', 'step.snow': 'Snow', 'step.sand': 'Sand', 'step.wood': 'Bridges and boards' }],
  ['Loot', 'More notes and more shine as it gets rarer. Legendary plays the call from your music.', { 'loot.toss': 'Item flies out', 'loot.land.common': 'Common lands', 'loot.land.magic': 'Magic lands', 'loot.land.rare': 'Rare lands', 'loot.land.legendary': 'Legendary lands', 'loot.take.common': 'Pick up common', 'loot.take.magic': 'Pick up magic', 'loot.take.rare': 'Pick up rare', 'loot.take.legendary': 'Pick up legendary', 'loot.gold': 'Coins', 'chest.creak': 'Chest shivers', 'chest.open': 'Chest opens', 'chest.shut': 'Chest is sealed' }],
  ['Puzzles', 'The three bells ring A, D and E, the call that opens Amber Road.', { 'puzzle.bell': 'Lowest bell', 'puzzle.lantern': 'Lantern lit', 'puzzle.wrong': 'Wrong order', 'puzzle.out': 'Lantern burns down', 'puzzle.solved': 'Solved' }],
  ['Gatewarden', 'The first boss: four tonnes of old machine. Each warning should be easy to tell from the others, because it says how to dodge.', { 'warn.slam': 'Warning: hammer slam', 'warn.sweep': 'Warning: sweep', 'warn.toss': 'Warning: throws a stone', 'warn.charge': 'Warning: charge', 'warn.stomp': 'Warning: stomp', 'warn.waves': 'Warning: stomp with rings', 'boss.step': 'Footfall', 'boss.slam': 'Hammer lands', 'boss.sweep': 'Hammer sweeps', 'boss.stomp': 'Stomp', 'boss.wave': 'Ring spreads', 'boss.charge': 'Charge begins', 'boss.crash': 'Runs into a stone', 'boss.stone': 'Block lands', 'boss.wake': 'It wakes', 'boss.burst': 'Armour bursts off', 'boss.calm': 'Beaten: it is set free', 'boss.gate': 'Its gate stands again', 'boss.rest': 'Goes back to sleep' }],
  ['Menus', 'Small, wooden and soft.', { 'ui.move': 'Move to a button', 'ui.select': 'Press', 'ui.back': 'Go back', 'ui.open': 'Open a screen', 'ui.close': 'Close a screen', 'ui.deny': 'Not possible', 'ui.equip': 'Put on an item', 'ui.upgrade': 'Upgrade' }],
];

type Cue = [number, SoundName, number?]; // seconds, sound, semitones
const steps = (from: number, n: number, ground: SoundName): Cue[] => Array.from({ length: n }, (_, i) => [from + i * 0.272, ground]);
const SCENES: Record<string, Cue[]> = {
  'Three hits on a machine': [[0, 'swing.light'], [0.08, 'hit.metal'], [0.48, 'swing.light', 1.5], [0.57, 'hit.metal'], [1.1, 'swing.heavy'], [1.21, 'slam'], [1.21, 'hit.metal'], [1.21, 'hit.heavy'], [1.24, 'break.metal']],
  'A miss, then a critical hit': [[0, 'swing.light'], [0.5, 'swing.light', 1.5], [1.3, 'swing.light'], [1.38, 'hit.stone'], [1.38, 'hit.crit']],
  'Beat it, legendary drop, pick it up': [[0, 'swing.light'], [0.08, 'hit.leaf'], [0.08, 'hit.heavy'], [0.11, 'break.leaf'], [0.13, 'loot.toss'], [0.13, 'loot.toss'], [0.63, 'loot.land.common'], [0.65, 'loot.land.legendary'], ...steps(2.6, 4, 'step.grass'), [3.7, 'loot.take.legendary']],
  'Run from paving into leaves': [...steps(0, 7, 'step.stone'), ...steps(1.904, 8, 'step.grass')],
  'Hit, dodge away, heal': [[0, 'hurt'], [0.5, 'dodge'], [0.92, 'land'], ...steps(1.2, 4, 'step.stone'), [2.6, 'heal']],
  'Three bells, then the chest': [[0, 'puzzle.bell'], [0.7, 'puzzle.bell', 5], [1.4, 'puzzle.bell', 7], [1.75, 'puzzle.solved'], [3.4, 'chest.creak'], [3.82, 'chest.open']],
  'Gatewarden: six warnings and what follows': [[0, 'warn.slam'], [1.1, 'boss.slam'], [3, 'warn.sweep'], [3.98, 'boss.sweep'], [6, 'warn.toss'], [7.9, 'boss.stone'], [9, 'warn.charge'], [10.1, 'boss.charge'], [11.2, 'boss.crash'], [14, 'warn.stomp'], [15, 'boss.stomp'], [17, 'warn.waves'], [18, 'boss.stomp'], [18.65, 'boss.wave'], [19.95, 'boss.wave'], [21.25, 'boss.wave']],
  'Gatewarden: beaten and set free': [[0, 'hit.metal'], [0, 'hit.heavy'], [0.05, 'boss.calm'], ...Array.from({ length: 15 }, (_, i): Cue => [4.6 + i * 0.2, 'boss.stone']), [9, 'boss.gate']],
  'Spin through a crowd': [[0, 'swing.spin'], [0.09, 'hit.leaf'], [0.09, 'hit.metal'], [0.14, 'hit.stone'], [0.33, 'hit.leaf'], [0.33, 'hit.metal'], [0.33, 'hit.heavy'], [0.36, 'break.leaf'], [0.38, 'hit.stone'], [0.41, 'break.stone']],
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const byId = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const KEY = 'fun.soundboard';
const marked = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } })());

/** The first press also starts sound and fetches the bank, so wait for that. */
async function when(run: () => void) {
  await mixer.start();
  await sounds.load();
  run();
}

for (const [name, cues] of Object.entries(SCENES)) {
  const b = el('button', name);
  b.onclick = () => when(() => { for (const [delay, sound, pitch] of cues) sounds.play(sound, { delay, pitch }); });
  byId('scenes').append(b);
}

const takes = new Map(sounds.list.map((s) => [s.name, s.takes])), left = new Set(takes.keys());
const group = (title: string, about: string, list: [SoundName, string][]) => {
  const grid = el('div', '', 'grid');
  for (const [name, label] of list) {
    left.delete(name);
    const row = el('div', '', 'row'), play = el('button', '', 'play'), flag = el('button', 'Change', 'flag'), n = takes.get(name)!;
    let k = 0;
    const note = el('span', n > 1 ? `${name}, ${n} recordings` : name);
    play.append(el('b', label), note);
    play.onclick = () => when(() => {
      note.textContent = n > 1 ? `${name}, ${k + 1} of ${n}` : name;
      sounds.play(name, { take: k });
      k = (k + 1) % n;
      row.classList.add('on');
      setTimeout(() => row.classList.remove('on'), 250);
    });
    flag.setAttribute('aria-pressed', String(marked.has(name)));
    flag.setAttribute('aria-label', `Change ${label}`);
    flag.onclick = () => {
      if (!marked.delete(name)) marked.add(name);
      flag.setAttribute('aria-pressed', String(marked.has(name)));
      try { localStorage.setItem(KEY, JSON.stringify([...marked])); } catch { /* lasts for this visit */ }
    };
    row.append(play, flag);
    grid.append(row);
  }
  byId('groups').append(el('h2', title), el('p', about), grid);
};
for (const [title, about, list] of GROUPS) group(title, about, Object.entries(list) as [SoundName, string][]);
if (left.size) group('New', 'Not described yet.', [...left].map((n) => [n, n]));

let music: Music | null = null;
byId<HTMLInputElement>('music').onchange = (e) => {
  const on = (e.target as HTMLInputElement).checked;
  void when(() => { mixer.out('music').gain.value = on ? 1 : 0; if (on) music ??= new Music(); });
};
for (const g of ['music', 'effects'] as const) {
  const s = byId<HTMLInputElement>(`${g}-volume`);
  s.value = String(mixer.volume(g));
  s.oninput = () => mixer.setVolume(g, +s.value);
}
byId('copy').onclick = async (e) => {
  const b = e.target as HTMLButtonElement, pc = (g: 'music' | 'effects') => `${Math.round(mixer.volume(g) * 100)}%`;
  const text = `Sounds to change: ${[...marked].join(', ') || 'none'}. My volumes: music ${pc('music')}, effects ${pc('effects')}.`;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = text; }
  setTimeout(() => { b.textContent = 'Copy my notes'; }, 4000);
};
mixer.listen();
