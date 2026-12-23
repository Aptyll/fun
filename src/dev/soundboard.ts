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
  ['Rustling', 'Marimba and twigs. A small pack hunter.', { 'enemy.rustling.wake': 'Notices you', 'warn.rustling.leap': 'Warning: leap', 'enemy.rustling.leap': 'Leaps', 'enemy.rustling.land': 'Lands', 'enemy.rustling.hit': 'Is hit', 'enemy.rustling.end': 'Falls apart into leaves' }],
  ['Scrapjaw', 'A steel drum and tin lids. A walking mortar that bites.', { 'enemy.scrapjaw.wake': 'Notices you', 'warn.scrapjaw.bite': 'Warning: bite, a jaw cranked open', 'enemy.scrapjaw.bite': 'Bites', 'warn.scrapjaw.mortar': 'Warning: mortar, a pipe filling up', 'enemy.scrapjaw.fire': 'Fires', 'enemy.scrapjaw.shell': 'Shell bursts into mist', 'enemy.scrapjaw.hit': 'Is hit', 'enemy.scrapjaw.end': 'Falls apart', 'enemy.step.scrapjaw': 'Footstep' }],
  ['Ruinbound', 'Timpani and wood blocks. A slow heap of old wall that opens after its slam.', { 'enemy.ruinbound.wake': 'Notices you', 'warn.ruinbound.slam': 'Warning: slam, a stone is hauled up', 'enemy.ruinbound.slam': 'Slams, and stands open', 'warn.ruinbound.sweep': 'Warning: sweep', 'enemy.ruinbound.sweep': 'Sweeps', 'warn.ruinbound.ridge': 'Warning: ridge of stone along a line', 'enemy.ruinbound.open': 'Knocked off balance', 'enemy.ruinbound.hit': 'Is hit', 'enemy.ruinbound.end': 'Falls apart', 'enemy.step.ruinbound': 'Footstep' }],
  ['Lampwright', 'A felt piano and a low hand bell. Shelters the others in its light.', { 'enemy.lampwright.wake': 'Notices you', 'warn.lampwright.toss': 'Warning: three sparks', 'enemy.lampwright.toss': 'A spark leaves', 'enemy.lampwright.spark': 'A spark lands', 'warn.lampwright.flash': 'Warning: flash', 'enemy.lampwright.flash': 'Flashes', 'enemy.lampwright.dark': 'Its light goes out', 'enemy.lampwright.hit': 'Is hit', 'enemy.lampwright.end': 'Falls apart' }],
  ['Drumlin', 'Hand drums. Curls up and rolls at you.', { 'enemy.drumlin.wake': 'Notices you', 'warn.drumlin.roll': 'Warning: a drum roll before it rolls', 'enemy.drumlin.roll': 'Rolls', 'enemy.drumlin.crash': 'Runs into something and is dizzy', 'enemy.drumlin.hit': 'Is hit', 'enemy.drumlin.end': 'Falls apart' }],
  ['Floeguard', 'Deep glass and creaking ice. Slow, with a shield.', { 'enemy.floeguard.wake': 'Notices you', 'warn.floeguard.smash': 'Warning: big slam, a long creak', 'enemy.floeguard.smash': 'Slams', 'warn.floeguard.shove': 'Warning: shield push, a scrape', 'enemy.floeguard.shove': 'Pushes', 'enemy.floeguard.block': 'Its shield turns your blow aside', 'enemy.floeguard.open': 'Its shield is knocked away', 'enemy.floeguard.hit': 'Is hit', 'enemy.floeguard.end': 'Falls apart', 'enemy.step.floeguard': 'Footstep' }],
  ['Padcroak', 'Bubbles and a ridged wooden frog. Grabs with its tongue.', { 'enemy.padcroak.wake': 'Notices you', 'warn.padcroak.tongue': 'Warning: tongue, the pouch fills', 'enemy.padcroak.tongue': 'Tongue shoots out', 'enemy.padcroak.catch': 'Catches you', 'enemy.padcroak.stuck': 'Tongue is stuck', 'warn.padcroak.flop': 'Warning: belly flop', 'enemy.padcroak.flop': 'Lands on its belly', 'enemy.padcroak.hit': 'Is hit', 'enemy.padcroak.end': 'Falls apart', 'enemy.step.padcroak': 'Footstep' }],
  ['Nightbloom', 'A harp and plucked strings. Can only be hurt while open.', { 'enemy.nightbloom.wake': 'Notices you', 'warn.nightbloom.open': 'Warning: petals open', 'warn.nightbloom.ring': 'Warning: sparks gather', 'enemy.nightbloom.ring': 'Ring of sparks leaves', 'warn.nightbloom.snap': 'Warning: about to snap shut', 'enemy.nightbloom.snap': 'Snaps shut', 'enemy.nightbloom.shut': 'You strike it while it is shut', 'enemy.nightbloom.hit': 'Is hit while open', 'enemy.nightbloom.end': 'Falls apart' }],
  ['Prismsnail', 'A wet finger on glass. Sweeps a beam of light.', { 'enemy.prismsnail.wake': 'Notices you', 'warn.prismsnail.beam': 'Warning: beam, the glass sings higher', 'enemy.prismsnail.beam': 'Beam, for as long as it turns', 'warn.prismsnail.flash': 'Warning: flash', 'enemy.prismsnail.flash': 'Flash', 'enemy.prismsnail.tired': 'Worn out: strike now', 'enemy.prismsnail.hit': 'Is hit', 'enemy.prismsnail.end': 'Falls apart' }],
  ['Geodling', 'Knocking stones with small bells inside. Splits in two.', { 'enemy.geodling.wake': 'Notices you', 'warn.geodling.stomp': 'Warning: stomp', 'enemy.geodling.stomp': 'Stomps', 'enemy.geodling.split': 'Splits into two halves', 'warn.geodling.lunge': 'Warning: a half lunges', 'enemy.geodling.lunge': 'Lunges', 'enemy.geodling.seek': 'The halves look for each other', 'enemy.geodling.close': 'They close up again', 'enemy.geodling.hit': 'Is hit', 'enemy.geodling.end': 'Falls apart' }],
  ['Dunedelver', 'A double bass under the sand. Tunnels under you.', { 'enemy.dunedelver.wake': 'Notices you', 'enemy.dunedelver.tunnel': 'Digs: repeats while it moves underground', 'warn.dunedelver.burst': 'Warning: about to burst out', 'enemy.dunedelver.burst': 'Bursts out', 'enemy.dunedelver.shake': 'Shakes off the sand: strike now', 'enemy.dunedelver.dive': 'Dives back in', 'enemy.dunedelver.hit': 'Is hit', 'enemy.dunedelver.end': 'Falls apart' }],
  ['Galewing', 'A music box and canvas. A wind-up bird.', { 'enemy.galewing.wake': 'Notices you', 'warn.galewing.gust': 'Warning: gust, the key is wound', 'enemy.galewing.gust': 'Gust', 'warn.galewing.swoop': 'Warning: swoop, a falling whistle', 'enemy.galewing.swoop': 'Swoops', 'enemy.galewing.down': 'Winds down: strike now', 'enemy.step.galewing': 'Wingbeat', 'enemy.galewing.hit': 'Is hit', 'enemy.galewing.end': 'Falls apart' }],
  ['Elite powers', 'Strong enemies carry one of these on top of their own sounds. Each warning grows until the moment you must be gone.', { 'warn.ringing.ring': 'Ringing, warning: a bell heard backwards', 'enemy.ringing.ring': 'Ringing: the ring runs out, roll through it', 'enemy.smouldering.trail': 'Smouldering: the ground catches fire behind it', 'warn.brimming.burst': 'Brimming, warning: a kettle about to blow', 'warn.brimming.last': 'Brimming, warning: its last burst, longer and higher', 'enemy.brimming.burst': 'Brimming: bursts', 'warn.tethered.line': 'Tethered, warning: a line of light hums up', 'enemy.tethered.lit': 'Tethered: the line burns now', 'enemy.tethered.snap': 'Tethered: its companion is beaten, strike now', 'warn.drawing.pull': 'Drawing, warning: air whirls you in, ever faster', 'enemy.drawing.crush': 'Drawing: crushes what is close' }],
  ['Ember guard and Falling star', 'The two abilities you learn later.', { 'guard.raise': 'Guard goes up', 'guard.catch': 'A blow is caught and answered', 'guard.again': 'Another blow is caught', 'star.call': 'You call the star', 'star.fall': 'It comes down', 'star.land': 'It lands', 'star.small': 'A small one lands (Shower)', 'star.draw': 'It pulls enemies in (Draw)' }],
  ['Watchfire', 'A small fire you set down. It answers each blow you land near it.', { 'watch.set': 'Set down', 'watch.flare': 'Answers a blow', 'watch.out': 'Its time is over', 'watch.home': 'Homeward fire: it flies back to you' }],
  ['Legendary items', 'Warm and in the key of the music, so they are never taken for a warning.', { 'legend.suns.rise': 'Greatsword: a small sun is left behind', 'legend.bell.full': 'Cleaver: ready to toll', 'legend.bell.toll': 'Cleaver: tolls', 'legend.swallows.loose': 'Longblade: swallows fly out', 'legend.hush.slow': 'Cloak: the world slows', 'legend.glass.whole': 'Mail: the glass shell is whole', 'legend.glass.burst': 'Mail: the shell bursts for you', 'legend.road.lamp': 'Lantern: a lamp is set down', 'legend.oak.grow': 'Acorn: an oak grows', 'legend.leaves.whirl': 'Leaf: leaves whirl around you' }],
  ['The dark village', 'Before its lamp is lit. Neither should give away what it is.', { 'dough.village': 'A thump somewhere in the mist', 'knock.village': 'You knock on a home' }],
  ['A village wakes', 'Under the music, which carries the feeling: these are only what hands and houses do.', { 'wake.village.lift': 'You lift the flame; it is gone before the lamp catches', 'wake.village.catch': 'The great lamp catches', 'wake.village.home': 'Light reaches a home', 'wake.village.loaf': "The baker's sign: a knock on a loaf", 'wake.village.kettle': "The kettle's sign: a lid settles", 'wake.village.foxes': "The foxes' sign: small paws behind bigger ones" }],
  ['The Wandering Hill', 'A stone giant with a maple on its back, who crosses the land.', { 'boss.hill.rise': 'Climbs over the edge', 'boss.step.hill': 'Footstep', 'warn.hill.stomp': 'Warning: stomp', 'boss.hill.stomp': 'Stomp', 'warn.hill.sweep': 'Warning: sweep', 'boss.hill.sweep': 'Sweep', 'warn.hill.shake': 'Warning: shakes boulders loose', 'boss.hill.boulder': 'A boulder lands', 'boss.hill.crystal': 'A crystal breaks', 'boss.hill.kneel': 'Goes down on its knees', 'boss.hill.freed': 'Set free' }],
  ['Gatewarden', 'The first boss: four tonnes of old machine. Each warning should be easy to tell from the others, because it says how to dodge.', { 'warn.slam': 'Warning: hammer slam', 'warn.sweep': 'Warning: sweep', 'warn.toss': 'Warning: throws a stone', 'warn.charge': 'Warning: charge', 'warn.stomp': 'Warning: stomp', 'warn.waves': 'Warning: stomp with rings', 'boss.step': 'Footfall', 'boss.slam': 'Hammer lands', 'boss.sweep': 'Hammer sweeps', 'boss.stomp': 'Stomp', 'boss.wave': 'Ring spreads', 'boss.charge': 'Charge begins', 'boss.crash': 'Runs into a stone', 'boss.stone': 'Block lands', 'boss.wake': 'It wakes', 'boss.burst': 'Armour bursts off', 'boss.calm': 'Beaten: it is set free', 'boss.gate': 'Its gate stands again', 'boss.rest': 'Goes back to sleep' }],
  ['The Thirsty Heron', 'The boss of Moonwater Gardens: a brass watering can on legs, with water inside. A brass bowl is struck and dipped, so its notes bend.', {
    'boss.heron.wake': 'Wakes', 'boss.heron.land': 'Stamps as it wakes', 'boss.step.heron': 'Footstep', 'warn.heron.stab': 'Warning: stab, the neck draws back', 'boss.heron.stab': 'Stab', 'warn.heron.beat': 'Warning: wings go up', 'boss.heron.beat': 'Wings beat',
    'warn.heron.jet': 'Warning: jet, water climbs a pipe', 'boss.heron.jet': 'Jet of water', 'warn.heron.fly': 'Warning: takes off', 'boss.heron.fly': 'In the air', 'warn.heron.dive': 'Warning: comes down on you', 'boss.heron.dive': 'Lands in water', 'boss.heron.stuck': 'Bill stuck in a millstone: strike now', 'boss.heron.free': 'Pulls free',
    'warn.heron.pour': 'Warning: tips to flood the court', 'boss.heron.pour': 'Pours', 'warn.heron.surge': 'Warning: get onto a dry stone', 'boss.heron.surge': 'Strikes the water', 'warn.heron.drink': 'Bends down to drink', 'boss.heron.drink': 'Drinks and mends: strike now', 'boss.heron.choke': 'Chokes', 'boss.heron.cough': 'Coughs up water',
    'boss.heron.wave': 'Ring through the water', 'boss.heron.phase': 'Next part of the fight', 'boss.heron.calm': 'Beaten and set free', 'boss.heron.fount': 'Becomes a fountain', 'boss.heron.rest': 'Goes back to sleep',
    }],
  ['The Harbourmaster', 'Boss of Golden Reach: a wheezing concertina, plucked ropes and knocks on ship timber. What it is about to do is heard in what its ropes do.', {
    'boss.harbour.wake': 'Wakes', 'boss.harbour.land': 'Stamps as it wakes', 'boss.step.harbour': 'Footstep', 'boss.harbour.scuttle': 'Scuttles away', 'warn.harbour.cast': 'Warning: throws its anchor', 'boss.harbour.cast': 'Anchor bites',
    'warn.harbour.haul': 'Warning: pulls itself along the chain', 'boss.harbour.haul': 'Arrives', 'boss.harbour.snag': 'Chain caught on a post: strike now', 'boss.harbour.uproot': 'Tears the post out', 'warn.harbour.whirl': 'Warning: swings the anchor wide', 'boss.harbour.whirl': 'Wide swing',
    'warn.harbour.reel': 'Warning: swings it close', 'boss.harbour.reel': 'Close swing', 'warn.harbour.pinch': 'Warning: pincer', 'boss.harbour.pinch': 'Pincer snaps', 'warn.harbour.stamp': 'Warning: six feet at once', 'boss.harbour.stamp': 'Stamp',
    'warn.harbour.gale': 'Warning: gale, get behind a post', 'boss.harbour.gale': 'Gale', 'warn.harbour.devils': 'Warning: whirlwinds', 'boss.harbour.devils': 'Whirlwinds let loose', 'boss.harbour.phase': 'Next part of the fight', 'boss.harbour.calm': 'Beaten: the winch lets go', 'boss.harbour.set': 'Lays its anchor down', 'boss.harbour.rest': 'Goes back to its post',
  }],
  ['The Great Snuffer', 'The last boss: a walking lamp of copper, wooden shutters and a horn that breathes light in. It should never be mistaken for the Gatewarden.', {
    'boss.snuffer.wake': 'Wakes', 'boss.step.snuffer': 'Footstep', 'warn.snuffer.snuff': 'Warning: hood slam, the hood goes up on its chain', 'boss.snuffer.snuff': 'Hood slam', 'warn.snuffer.sweep': 'Warning: wide sweep, the rim is dragged back',
    'boss.snuffer.sweep': 'Sweep', 'warn.snuffer.glare': 'Warning: beams, the shutters clap open', 'boss.snuffer.glare': 'Beams', 'warn.snuffer.sparks': 'Warning: sparks gather', 'warn.snuffer.spark': 'Warning: one spark falls', 'boss.snuffer.spark': 'A spark lands',
    'warn.snuffer.draw': 'Warning: breathes everything in', 'boss.snuffer.draw': 'Lets go', 'warn.snuffer.hush': 'Warning: puts the lamps out', 'boss.snuffer.hush': 'Shutters lock', 'boss.snuffer.out': 'A lamp goes out', 'boss.snuffer.lit': 'You light a lamp, first to third',
    'boss.snuffer.dazzle': 'Dazzled, everything flies open', 'boss.snuffer.wave': 'Ring along the ground', 'boss.snuffer.phase': 'Next part of the fight', 'boss.snuffer.land': 'Stamps as it wakes', 'boss.snuffer.calm': 'Beaten and set free', 'boss.snuffer.set': 'Lays its hood down', 'boss.snuffer.rest': 'Goes back to its post',
  }],
  ['The Bellwether', 'The lost bell-sheep of Bellfrost: fleece, packed snow, and a bell stopped with ice that rings clear once it is freed.', {
    'boss.bellwether.wake': 'Wakes', 'boss.step.bellwether': 'Hoof', 'warn.bellwether.butt': 'Warning: head butt, the bell knocks higher and higher', 'boss.bellwether.butt': 'Head butt', 'warn.bellwether.pounce': 'Warning: leap, the bell swings up once',
    'boss.bellwether.leap': 'Leaps', 'boss.bellwether.land': 'Lands', 'warn.bellwether.crack': 'Warning: ice about to break', 'boss.bellwether.crack': 'Ice breaks', 'warn.bellwether.kick': 'Warning: kicks behind it, three quick knocks',
    'boss.bellwether.kick': 'Kick', 'warn.bellwether.run': 'Warning: run, a hoof paws the ice twice', 'boss.bellwether.run': 'Runs', 'boss.bellwether.skid': 'Skids to a stop', 'boss.bellwether.stuck': 'Falls through the ice: strike the bell',
    'warn.bellwether.flock': 'Warning: snowballs, the fleece shakes', 'boss.bellwether.shake': 'Shakes out another row', 'boss.bellwether.roll': 'Snowballs roll', 'boss.bellwether.puff': 'A snowball bursts', 'warn.bellwether.storm': 'Warning: snowstorm',
    'boss.bellwether.stamp': 'Stamps', 'boss.bellwether.chip': 'Ice comes off the bell', 'boss.bellwether.ring': 'The bell rings: strike now', 'boss.bellwether.phase': 'Next part of the fight', 'boss.bellwether.calm': 'Beaten and set free',
    'boss.bellwether.chime': 'Its bell while it rests', 'boss.bellwether.rest': 'Goes back to its place',
  }],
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
  // each enemy in the order of a fight: it notices, warns, attacks, is hit and falls apart
  'Rustling': [[0, 'enemy.rustling.wake'], [1.2, 'warn.rustling.leap'], [1.82, 'enemy.rustling.leap'], [2.18, 'enemy.rustling.land'], [3, 'hit.leaf'], [3, 'enemy.rustling.hit'], [3.7, 'hit.leaf'], [3.7, 'enemy.rustling.end']],
  'Scrapjaw': [[0, 'enemy.scrapjaw.wake'], [2, 'warn.scrapjaw.mortar'], [2.95, 'enemy.scrapjaw.fire'], [4.1, 'enemy.scrapjaw.shell'], [5.2, 'warn.scrapjaw.bite'], [5.82, 'enemy.scrapjaw.bite'], [6.8, 'hit.metal'], [6.8, 'enemy.scrapjaw.hit'], [7.5, 'hit.metal'], [7.5, 'enemy.scrapjaw.end']],
  'Ruinbound': [[0, 'enemy.ruinbound.wake'], [2.2, 'warn.ruinbound.slam'], [3.45, 'enemy.ruinbound.slam'], [5.8, 'warn.ruinbound.sweep'], [6.75, 'enemy.ruinbound.sweep'], [8, 'warn.ruinbound.ridge'], [9.15, 'enemy.ruinbound.slam'], [10.6, 'hit.stone'], [10.6, 'enemy.ruinbound.hit'], [11.3, 'enemy.ruinbound.open'], [13, 'hit.stone'], [13, 'enemy.ruinbound.end']],
  'Lampwright': [[0, 'enemy.lampwright.wake'], [1.7, 'warn.lampwright.toss'], ...[0, 0.46, 0.92].flatMap((t): Cue[] => [[2.4 + t, 'enemy.lampwright.toss'], [3.25 + t, 'enemy.lampwright.spark']]), [5.4, 'warn.lampwright.flash'], [6.2, 'enemy.lampwright.flash'], [8, 'hit.metal'], [8, 'enemy.lampwright.hit'], [8.05, 'enemy.lampwright.dark'], [9.6, 'hit.metal'], [9.6, 'enemy.lampwright.end']],
  'Drumlin': [[0, 'enemy.drumlin.wake'], [1.5, 'warn.drumlin.roll'], [2.35, 'enemy.drumlin.roll'], [3.3, 'enemy.drumlin.crash'], [5, 'enemy.drumlin.hit'], [5.7, 'enemy.drumlin.end']],
  'Floeguard': [[0, 'enemy.floeguard.wake'], [1.6, 'enemy.floeguard.block'], [2.4, 'warn.floeguard.shove'], [2.95, 'enemy.floeguard.shove'], [4, 'warn.floeguard.smash'], [5.05, 'enemy.floeguard.smash'], [6.2, 'enemy.floeguard.hit'], [6.9, 'enemy.floeguard.end']],
  'Padcroak': [[0, 'enemy.padcroak.wake'], [1.2, 'warn.padcroak.tongue'], [2.15, 'enemy.padcroak.tongue'], [2.4, 'enemy.padcroak.catch'], [2.8, 'warn.padcroak.flop'], [3.88, 'enemy.padcroak.flop'], [5, 'enemy.padcroak.hit'], [5.7, 'enemy.padcroak.end']],
  'Nightbloom': [[0, 'enemy.nightbloom.wake'], [1.2, 'warn.nightbloom.open'], [2.5, 'warn.nightbloom.ring'], [3.1, 'enemy.nightbloom.ring'], [4.2, 'warn.nightbloom.snap'], [5.05, 'enemy.nightbloom.snap'], [6, 'enemy.nightbloom.hit'], [6.7, 'enemy.nightbloom.end']],
  'Prismsnail': [[0, 'enemy.prismsnail.wake'], [1.5, 'warn.prismsnail.beam'], [2.75, 'enemy.prismsnail.beam'], [5.2, 'enemy.prismsnail.tired'], [6.8, 'warn.prismsnail.flash'], [7.65, 'enemy.prismsnail.flash'], [9, 'enemy.prismsnail.hit'], [9.7, 'enemy.prismsnail.end']],
  'Geodling': [[0, 'enemy.geodling.wake'], [1.3, 'warn.geodling.stomp'], [2.1, 'enemy.geodling.stomp'], [3.2, 'enemy.geodling.hit'], [3.9, 'enemy.geodling.split'], [5.4, 'warn.geodling.lunge'], [5.95, 'enemy.geodling.lunge'], [7, 'enemy.geodling.end']],
  'Dunedelver': [[0, 'enemy.dunedelver.wake'], ...[1, 1.55, 2.1, 2.65].map((t): Cue => [t, 'enemy.dunedelver.tunnel']), [3, 'warn.dunedelver.burst'], [3.75, 'enemy.dunedelver.burst'], [4.4, 'enemy.dunedelver.shake'], [5.8, 'enemy.dunedelver.hit'], [6.5, 'enemy.dunedelver.end']],
  'Galewing': [[0, 'enemy.galewing.wake'], [1.3, 'warn.galewing.gust'], [2.15, 'enemy.galewing.gust'], [3.6, 'warn.galewing.swoop'], [4.5, 'enemy.galewing.swoop'], [5.3, 'enemy.galewing.down'], [7.2, 'enemy.galewing.hit'], [7.9, 'enemy.galewing.end']],
  'Gatewarden: six warnings and what follows': [[0, 'warn.slam'], [1.1, 'boss.slam'], [3, 'warn.sweep'], [3.98, 'boss.sweep'], [6, 'warn.toss'], [7.9, 'boss.stone'], [9, 'warn.charge'], [10.1, 'boss.charge'], [11.2, 'boss.crash'], [14, 'warn.stomp'], [15, 'boss.stomp'], [17, 'warn.waves'], [18, 'boss.stomp'], [18.65, 'boss.wave'], [19.95, 'boss.wave'], [21.25, 'boss.wave']],
  'Gatewarden: beaten and set free': [[0, 'hit.metal'], [0, 'hit.heavy'], [0.05, 'boss.calm'], ...Array.from({ length: 15 }, (_, i): Cue => [4.6 + i * 0.2, 'boss.stone']), [9, 'boss.gate']],
  'Thirsty Heron: its warnings and what follows': [[0, 'warn.heron.stab'], [0.86, 'boss.heron.stab'], [2.4, 'warn.heron.beat'], [3.45, 'boss.heron.beat'], [5, 'warn.heron.jet'], [6, 'boss.heron.jet'], [8.2, 'warn.heron.fly'], [8.95, 'boss.heron.fly'], [10.4, 'warn.heron.dive'], [11.4, 'boss.heron.stuck'], [15.5, 'boss.heron.free']],
  'Thirsty Heron: floods the court, drinks it, chokes': [[0, 'warn.heron.pour'], [0.7, 'boss.heron.pour'], [4, 'warn.heron.surge'], [6.3, 'boss.heron.surge'], [9, 'warn.heron.drink'], [9.8, 'boss.heron.drink'], [12.6, 'boss.heron.choke'], [13.65, 'boss.heron.cough'], [14.75, 'boss.heron.cough']],
  'Thirsty Heron: beaten and set free': [[0, 'hit.metal'], [0, 'hit.heavy'], [0.05, 'boss.heron.calm'], [6, 'boss.heron.fount']],
  'Harbourmaster: its warnings and what follows': [[0, 'warn.harbour.cast'], [1.2, 'boss.harbour.cast'], [1.6, 'warn.harbour.haul'], [2.55, 'boss.harbour.haul'], [4.5, 'warn.harbour.whirl'], [5.85, 'boss.harbour.whirl'], [5.85, 'warn.harbour.reel'], [7.2, 'boss.harbour.reel'], [8.6, 'warn.harbour.pinch'], [9.52, 'boss.harbour.pinch'], [11, 'warn.harbour.stamp'], [12.05, 'boss.harbour.stamp'], [13.5, 'warn.harbour.devils'], [14.5, 'boss.harbour.devils'], [16, 'warn.harbour.gale'], [19, 'boss.harbour.gale']],
  'Harbourmaster: its chain is caught on a post': [[0, 'warn.harbour.cast'], [1.2, 'boss.harbour.snag'], [5.8, 'boss.harbour.uproot']],
  'Great Snuffer: its warnings and what follows': [[0, 'warn.snuffer.snuff'], [1.12, 'boss.snuffer.snuff'], [3, 'warn.snuffer.sweep'], [4, 'boss.snuffer.sweep'], [5.8, 'warn.snuffer.glare'], [6.95, 'boss.snuffer.glare'], [8.6, 'warn.snuffer.sparks'], ...[0, 0.2, 0.4, 0.6].flatMap((t): Cue[] => [[9.15 + t, 'warn.snuffer.spark'], [10.1 + t, 'boss.snuffer.spark']]), [12, 'warn.snuffer.draw'], [14.45, 'boss.snuffer.draw']],
  'Great Snuffer: lamps out, lit again, dazzled': [[0, 'warn.snuffer.hush'], [1.5, 'boss.snuffer.out'], [1.5, 'boss.snuffer.hush'], [3.4, 'boss.snuffer.lit'], [4.6, 'boss.snuffer.lit'], [5.8, 'boss.snuffer.lit'], [5.85, 'boss.snuffer.dazzle']],
  'Great Snuffer: beaten and set free': [[0, 'hit.metal'], [0, 'hit.heavy'], [0.05, 'boss.snuffer.calm'], [6, 'boss.snuffer.set']],
  'Bellwether: its warnings and what follows': [[0, 'warn.bellwether.butt'], [1, 'boss.bellwether.butt'], [2.9, 'warn.bellwether.pounce'], [4.02, 'boss.bellwether.land'], [5.9, 'warn.bellwether.kick'], [6.62, 'boss.bellwether.kick'], [8.5, 'warn.bellwether.run'], [9.55, 'boss.bellwether.run'], [11.5, 'warn.bellwether.flock'], [13, 'boss.bellwether.roll'], [14.9, 'warn.bellwether.storm'], [15.95, 'boss.bellwether.stamp'], [17.9, 'warn.bellwether.crack'], [19.05, 'boss.bellwether.crack']],
  'Bellwether: the bell is freed, then the sheep': [[0, 'boss.bellwether.chip'], [0.5, 'boss.bellwether.chip'], [1, 'boss.bellwether.ring'], [5, 'boss.bellwether.calm'], [7.6, 'boss.bellwether.chime']],
  'Elites: all five powers': [[0, 'warn.ringing.ring'], [0.55, 'enemy.ringing.ring'], [2.6, 'warn.brimming.burst'], [3.65, 'enemy.brimming.burst'], [5.4, 'warn.tethered.line'], [6.2, 'enemy.tethered.lit'], [7.6, 'enemy.tethered.snap'], [9.4, 'warn.drawing.pull'], [10.95, 'enemy.drawing.crush'], [12.6, 'enemy.smouldering.trail'], [13, 'enemy.smouldering.trail'], [13.4, 'enemy.smouldering.trail']],
  'Ember guard: catch two blows': [[0, 'guard.raise'], [0.35, 'guard.catch'], [0.35, 'hit.metal'], [0.65, 'guard.again']],
  'Watchfire: set down, five blows answered, called home': [[0, 'watch.set'], ...[1, 1.4, 1.95, 3, 3.4].flatMap((t, i): Cue[] => [[t, i === 2 ? 'swing.heavy' : 'swing.light'], [t + 0.08, 'hit.leaf'], [t + 0.1, 'watch.flare']]), [4.6, 'watch.home']],
  'Falling star, then a shower of small ones': [[0, 'star.call'], [0, 'star.fall'], [0.85, 'star.land'], [3, 'star.call'], ...Array.from({ length: 6 }, (_, i): Cue[] => [[3 + i * 0.22, 'star.fall'], [3.85 + i * 0.22, 'star.small']]).flat()],
  'Hearthwick wakes (without its music)': [[0, 'wake.village.lift'], [4.7, 'wake.village.catch'], [6.7, 'wake.village.home'], [8.7, 'wake.village.loaf'], [10, 'wake.village.kettle'], [11.3, 'wake.village.foxes']],
  'Spin through a crowd': [[0, 'swing.spin'], [0.09, 'hit.leaf'], [0.09, 'hit.metal'], [0.14, 'hit.stone'], [0.33, 'hit.leaf'], [0.33, 'hit.metal'], [0.33, 'hit.heavy'], [0.36, 'break.leaf'], [0.38, 'hit.stone'], [0.41, 'break.stone']],
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const byId = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const KEY = 'fun.soundboard';
const marked = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } })());

/** The first press also starts sound and fetches the bank, so wait for that. */
sounds.needAll();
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

// a guessing game: can the warnings be told apart by ear alone?
const warnings = [...takes.keys()].filter((n) => /^warn\.\w+\.\w+$/.test(n)) as SoundName[], who = (n: string) => n.split('.')[1];
const mixed = new Set<string>(), names = [...new Set(warnings.map(who))];
let secret: SoundName | null = null, last: SoundName | null = null, right = 0, asked = 0;
const named = (n: string) => (n === 'snuffer' ? 'Great Snuffer' : n === 'heron' ? 'Thirsty Heron' : n === 'harbour' ? 'Harbourmaster' : n[0].toUpperCase() + n.slice(1));
const answers = names.map((n) => {
  const b = el('button', named(n));
  b.disabled = true;
  b.onclick = () => {
    if (!secret) return;
    asked++;
    if (n === who(secret)) right++; else mixed.add(`${secret} heard as ${n}`);
    byId('told').textContent = `${n === who(secret) ? 'Yes' : 'No'}, it was the ${named(who(secret))}. ${right} of ${asked} right.`;
    secret = null;
    for (const a of answers) a.disabled = true;
  };
  return b;
});
byId('names').append(...answers);
byId('ask').onclick = () => when(() => {
  const pool = warnings.filter((n) => n !== last);
  secret = last = pool[Math.floor(Math.random() * pool.length)];
  byId('told').textContent = 'Who was that?';
  byId('again').hidden = false;
  for (const a of answers) a.disabled = false;
  sounds.play(secret);
});
byId('again').onclick = () => when(() => { if (last) sounds.play(last); });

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
  const text = `Sounds to change: ${[...marked].join(', ') || 'none'}.${asked ? ` Guessed ${right} of ${asked} warnings.` : ''}${mixed.size ? ` Mixed up: ${[...mixed].join(', ')}.` : ''} My volumes: music ${pc('music')}, effects ${pc('effects')}.`;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = text; }
  setTimeout(() => { b.textContent = 'Copy my notes'; }, 4000);
};
mixer.listen();
