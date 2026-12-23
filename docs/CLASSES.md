# Playable classes

The hero is one small ember, the last coal of the Lamp Road. A class is the vessel it lives in: a crimson hood, a fox-eared cowl, a road lantern, an iron stove.
So the story, its scenes and every quest stay the same for all of them, and all of them have gold eyes in the dark. Gold is the hero's colour: blue belongs to the
teleporter, pink to enemies.

| Class | Vessel | Weapon | Plays |
| --- | --- | --- | --- |
| Emberblade | crimson hood, ivory and steel | great blades | up close, in the middle of them |
| Wayfinder | fox-eared cowl, leaf mantle | longbow | from afar, always moving |
| Lantern Sage | road lantern, night-blue coat, misty hat and mantle | staves with a lamp: crook, hoop staff, lamp post | controls crowds with light |
| Forgeheart | iron stove, chimney and grate | hammer and shield | slow, sturdy, close |

Only classes with `ready: true` are offered to players. Until then: `?class=forgeheart` plays one, `?classes` shows them all on the choice screen. What a class does
not have yet it borrows from the Emberblade, so it can be built and merged in small pieces.

## Rules that hold for every class

- **One or two abilities for each role**, on the same keys: `around`, `arrive`, `ahead`, `guard`, `call`, and the dodge. Gear, sets and powers ask `roleOf(move)` and
  never name a move, and their words use `called('around')`. That is why every power works for every class. Guard and call are learned on the way, and so are the
  second abilities, which the player can put on a key instead of the first (`LEARNED` in `src/game/levels.ts`).
- **Two shapes for each ability**, which change how it moves and not only its numbers. **Both must work together**, because mastery can join them: ask
  `forms.has(id)` for each on its own. The other steps of a path are shared by all classes, see `ABILITIES.md`.
- **The skeleton of `tools/blender/hero.py`**, unchanged. Then all walking, rolling, falling and scene clips work, and so do cloaks, mail and belt charms.
- **Seen from the game's camera**, 47 degrees up: tell-tale shape in the first glance, eyes visible from above, no copy of another class's outline.
- **Progress is separate.** Each hero has their own gear, quests, abilities and places. Never change a class's id, or that progress is lost.
- Clean fantasy: tools, lamps, woodcraft, smithing. No occult signs, no idols.

## The Lantern Sage

`tools/blender/sage.py` bakes the model, `src/classes/sage/` holds everything else: `moves.ts` (poses, damage, waits), `abilities.ts` (words), `craft.ts` (what each move does; all
numbers are in `LIGHT`), `lamp.ts` (the lamp that swings on the crook), `light.ts` (glows, pools and shafts of light, asked for anew every frame).

- **Dazzled**: an enemy moves at 40% speed, starts no attack and takes 15% more from the Sage (`Enemy.dazzle`). An attack already begun goes on, so its warning stays true.
  Elites recover twice as fast. Bosses are not slowed, but take the extra damage.
- **Lured** (`Enemy.lure`): an enemy goes for a place instead of the hero. New enemies should ask `toHero()` and `prey` where the hero is, not `arena.hero`.
- No outlines on the ground: they read as ritual circles, and as an enemy's warning. Slanted eyes over a bright line looked like a carved pumpkin, so the eyes are round.
- **Staves** come from `tools/blender/crooks.py`. The lamp is a mesh of its own (`<kind>-<rarity>-lamp`) and hangs from the hook listed in `src/items/art.ts`; move it in both files.
  A legendary sun is a plain disc with rays: with a ring and a dot it looked like an eye.
- Look: `node tools/abilities.mjs --class=sage` (abilities among enemies) and `node tools/moves.mjs --class=sage mote beam walk` (poses). Simulated fights: `node tools/balance.mjs --class=sage`.

## Building one

1. **Model.** Shapes for all four are in `tools/blender/classes.py`, made for pictures: they are posed and not baked. Follow `build()` in `hero.py`: the same objects
   (`body`, `plates`, `cape`, `tailL`, `tailR`, `tabard`, `sword`), the same bones, eyes and cloth. Mail takes the place of `plates` and the tails. Set `model` in `classes.ts`.
2. **Weapons.** New kinds in `KINDS` in `src/loot/items.ts` with `for: '<class>'`, art in all four rarities like `tools/blender/weapons.py`, one legendary power each.
   From the first such kind on, the class finds its own weapons and no others.
3. **Way of fighting.** A style in `src/hero/styles.ts` for each weapon kind: stance, chain of moves, what each does.
4. **Everything that is not a blade blow** goes into a `Craft` (see `classes.ts`), in `src/classes/<class>/`. The hero calls `begin` when a move starts, `land` when it
   strikes (return true to replace the blow), `update` every frame and `clear` on travel. Moves, attack numbers and forms that only one class has join in `src/classes/moves.ts`. Hurt enemies through `combat.strike` with `from: hero`, or gear will not answer.
   A weapon in the left hand: add the class to `LEFTY` in `who.ts`. Shared clips and scenes are then mirrored, `grip` is the left hand, `free` the right, and `two` how much
   the right hand is on the string. Attacks from afar set `aimed: true`, so the enemy pointed at wins over a closer one.
5. **Abilities.** A list like `ABILITIES` in `src/hero/forms.ts`. Never rename the id of a form.
6. **Balance.** `docs/BALANCE.md`. A class that hits from afar must pay for it in damage or health.
   `node tools/balance.mjs --class=<id>` plays the fights with it and `node tools/abilities.mjs --class=<id>` pictures its abilities. A file in `tools/checks/` that exports
   `query = 'class=<id>'` is run in a page of its own.
7. `tools/blender/classes.py /tmp/pictures <class>` and `portraits.py /tmp/pictures <class>` make its picture for the choice screen.
8. `ready: true`, once it is as finished as the Emberblade.
