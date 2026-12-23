# Characters and quests

A quest is a short errand someone asks for in person. It sends the hero to look around, fight or find something, and it changes
something in the world that stays changed.

- **One step at a time, no quest list.** Two short lines at the upper right say what to do next and why (`goals.ts`). The person asking waves and has a flame over their head. A single ember then leads the way around water and walls (`route.ts`), and hides during a fight.
- **Short.** One or two sentences a page, five pages at most. How to write conversations with answers: `DIALOGUE.md`. The story behind it is in `STORY.md`.
- **Never in the way.** The player can leave a talk at any time; a quest only starts or finishes after the last line.
- **Forgiving.** Things done before being asked count. Progress is saved at each step.
- **Colours.** Friendly light is warm amber. Hot pink belongs to enemies, blue to the teleporter.

## Light the road (Amber Cliffs)

Barnaby, a pedlar tortoise, has just found his way out of the mist. The four road lamps have no flame, though the ground around them stays warm, so the people behind him cannot
follow. The hero stands beside each lamp for a second and it catches, unless an enemy is within 7 metres. Once all four burn, the smaller
lanterns off the road wake too. Back at Barnaby, his own
lantern takes the flame and the hero gains 20 health for good. Clear `fun.quests` in the browser's local storage to start again.

No quest is ever needed to travel: every portal works from the start.

## Hearthwick, the first village (ready, but not in the game yet)

`src/quests/hearthwick.ts` takes the place of "Light the road" as soon as `hearthwick` stands in `ROUTE` (src/maps/index.ts). Until it opens for everybody, `?hearthwick` in the address puts it there.

The hero wakes in the orchard east of the clearing (`src/maps/autumn/orchard.ts`, also only with `?hearthwick`). Nobody speaks there and nothing is written on screen:
apples rolled down the lane and the last burning lamp lead on, and the teleporter dims itself until Barnaby has been met. The guiding light helps only after 40 seconds.
Walk the whole path by script with `node tools/firsthour.mjs`. `quests.mark` says where the next goal lies, for a map of the land.

1. Barnaby calls out once by the last burning lamp, tells of Hearthwick and its forty people, and sends the hero to the Gatewarden. After that the road is quiet.
2. The Gatewarden, freed, gives back the lamp's wick. `found` already keeps that, so a boss freed early or in an old save counts.
3. Nell, the one who stayed, explains it again for a hero who came by portal. The lamp itself says it has no wick.
4. The hero lights the lamp. That is saved before anything is seen; the village's own light and scenes follow from it.
5. Nell asks about her husband in Bellfrost, which is the reason to go on. Barnaby stands in the square from the next visit.

The gain is the same 20 health as before, never twice. Road lamps are scenery: they burn once Hearthwick does, and those an old save had lit stay lit.
Its people live in `src/villagers/hearthwick.ts`; the quest only talks to them (`folkOf(world).people`). `village.stands` says where Barnaby stands.

Three quiet moments belong to it. None is a task, none is rewarded, and no guide points to them:

- **The line before the gate** (`src/quests/waiting.ts`): near the baskets a voice counts three numbers, once. Whoever sits down beside the wooden duck and stays hears two more lines, and one from the freed Gatewarden.
- **Somebody in the dark** (`src/quests/knocking.ts`): thumping in the mist, homes to knock on, and no guide until Nell calls or 40 seconds have passed.
- **What Linden did** (`theGreatLamp`): he waits on the south bridge, tells only the hero, and Nell asks once. Both answers bring him in, and people remember which it was.
What quests leave the hero is in `src/quests/gains.ts` and is given at the start, whichever land is played.

## The later maps

One quest each, and each is a different kind of thing to do. All four end with the giver's lantern lit and a lasting gain.

| Quest | What the hero does | What changes | Gain |
| --- | --- | --- | --- |
| **The silent bell** (Bellfrost, Ansel) | Strikes the great bell free of its ice, then keeps it ringing. Four lost travellers walk only while they hear it, or while the hero's own light is close | They cross the ice to the cabin and stay | 10 armour |
| **The drowned garden** (Moonwater Gardens, Hester) | Opens three water gates, in any order | The lawn drains and the great wheel turns | 3 health for every foe beaten |
| **One more flight** (Golden Reach, Tamsin) | Follows footprints that show only in the hero's light, carries a fan and a sail back (swinging or rolling drops them), then gives most of the hero's health to light the launch | It flies off and brings three people home | 6% faster |
| **The last daylight** (Glasswood, Umber) | Turns three glasses, one to three turns each, until daylight from the old tree runs from one to the next and on to Tallow | The light stays | 15% more damage |

- None of them is a puzzle. Nothing can be done wrong, and what is done stays done. Noah: "it should be easier to progress through a level".
- The ember leads from the first word to the last. In Golden Reach it keeps to the footprints.
- `node tools/quests.mjs [map]` plays them on foot and takes pictures. `tools/checks/later-quests.mjs` finishes each one in the automatic check.
- After the quest, small talk goes round through `folk.next`. The first of it is about the map's boss, and changes once `found.has('boss/<name>')`. It hints and never sends: nobody has to meet a boss.
- `quests.log.restored(map)` answers whether a map's main quest is finished, from any map.
- Quest models are in `errands.glb` (`tools/blender/errands.py`). `Parts` hangs them in the world, and `talk.offer` gives something to do by hand.

## The next step on screen

`src/quests/goals.ts` holds the lines, worked out from saved progress alone: one `aim` and one `why` for every step of every land. The first step has a line too, because
a player may walk past the person who would explain it. `why` names who needs it. `src/ui/tracker.ts` shows them, steps back in a fight, and can be switched off in Settings.
A quest that gains or loses a step needs its line there; `tools/checks/main-quest.mjs` fails without one.

## Villages and people who came home

`src/quests/villages.ts` is the only record, and answers for every land without loading its map:
`villageLit(map)`, `onVillageLit(f)`, `isHome(person)`, `onHome(f)`. Only the main quest calls `lightVillage`. It saves first and tells everyone after, so a scene
that is skipped or cut short loses nothing. No village can be lit yet; the first will be Hearthwick.

## Adding a character

1. Model it like `tools/blender/barnaby.py`: parts named `body`, `head`, `lids`, `arm` and `lantern`, each around its own joint, facing -Y.
2. Describe it in `src/folk/<name>.ts` with its lines, naming the model file. It is fetched just after play starts on a map that needs it, so it adds nothing to the first wait.
3. Give it a `manner`: its own wave, habits and moment of joy, on top of the breathing, blinking and turning everyone shares. Extra parts, such as
   ears or a tail, are listed in `more`. `folk.cheer()` plays the joy. `node tools/folk.mjs bellfrost --sheet=9` photographs all of it.
4. With no quest yet, list it as `meet(LOOK, LINES, STAND)` in `src/quests/quests.ts`: it waves until greeted, then has small talk. A quest replaces that line.

## Who lives where

| Who | Where | What they are | How they talk |
| --- | --- | --- | --- |
| Barnaby | Amber Cliffs | Old tortoise, pedlar | Unhurried, dry, always about the kettle |
| Ansel | Bellfrost, by the cabin | Very large bear, the bell-ringer. Told to silence the bell, he obeyed and regrets it | Whispers. Very short sentences. Sorry about the noise |
| Hester | Moonwater Gardens, by the lily pool | Heron, head gardener. Still lays the table for twelve | Exact numbers. Corrects herself. Never rounds |
| Tamsin | Golden Reach, by the awning at the ship | Jerboa, last hand of the sky-ship, in her captain's coat | A rush of ship's words. "Captain says." "Log it" |
| Umber | Glasswood, by the spring | Old mole, glassblower. Taught Tallow and is still fond of him. Nearly blind | Asks more than she tells, trails off. Light is warm or cold, glass rings true or flat |

Keep fights further off than anyone stands to talk, so saying hello never wakes one; `tools/checks/company.mjs` checks it. Each has met Maren, always a little too late to keep her. Their lanterns are dark until a quest lights them through `flame`.
Once their quest is done they have three things to say in turn (`folk.next`), and `manner` gets `glad`, so a habit can change too: Ansel stops hushing and swings his own bell.
The later four share paint, eyes, clothes and lanterns from `tools/blender/folkparts.py`; `python ansel.py --preview=FILE --turn=25` shows one in seconds.

## Adding a quest

Write a function `(here: Here) => Errand` like `lightTheRoad` in `src/quests/road.ts` and list it under its map in `src/quests/quests.ts`.
It runs again each time the hero arrives on the map, so set the world up from `log.of(id)` first. `talk.add` gives a character
something to say, `sparks.lead` shows the way on foot to any place someone can stand beside, `world.lit` turns road lamps up and down, `world.flame` only what burns in their glass, and `fight` tells who was beaten.

A small favour, asked for and finished in conversation, needs no steps of its own. `quest(log, plan, gain)` in `src/quests/quest.ts` keeps it:

```ts
const letters = quest(log, { id: 'letters', title: 'Undelivered', why: 'Three people are still waiting for a letter.', aim: 'Bring three letters to their doors', reward: '5 armour' },
  () => hero.stats.set('quest:letters', { add: { armour: 5 } }));
letters.accept(); letters.finish(); // saved; `gain` runs once now, and again on each visit, so it sets and never adds
```
