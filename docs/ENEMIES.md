# Enemies

Each enemy is made from something already in the ruin. They share one hostile colour, hot pink, so a threat never
reads as the hero (gold), the teleporter (blue) or the violet mist.

**Tone:** clean storybook adventure. No skulls, horns, undead, blood, ritual or dark magic.
Beaten enemies fall apart into leaves, gears and blocks. A deadly blow looks like no other: the body leaves along it in a narrow fan, light parts first and the heaviest last; the brightest moment is the first; what is left lies still, loses its pink, and sinks piece by piece (`src/enemies/remains.ts`). Every kind may have its own ending (`ending` in its file): a Rustling goes in a gust of leaves, a Scrapjaw's shell skids away, a Lampwright's empty clothes sink while the lantern that was its head burns on in gold, a Ruinbound collapses where it stood. The last of a group of three or more holds time a little longer; kills in quick succession hold it shorter. Look at them with `node tools/kill.mjs`.

| Enemy | Role | Size | Attack idea | What gives it away |
| --- | --- | --- | --- | --- |
| Rustling | Swarm ambusher | 1.2 m | Running leap, in packs of three to five | Eyes in a shrub that ignores the wind |
| Scrapjaw | Ranged machine | 2.0 m | Mortar lobs mist that lingers on the ground | Throat and barrel brighten before it fires |
| Ruinbound | Slow heavy | 3.2 m | Wide overhead slam with a pillar drum | Chest gap opens after the slam and takes extra damage |
| Lampwright | Ranged, support | 2.8 m | Tosses sparks from its lantern, shields nearby enemies in its light | Backs away from the hero |

The Lampwright is a lamp-keeping machine that has lost its way. All four fight in the Amber Cliffs.

## How they fight
- **Balance:** every enemy but the smallest has a balance that blows wear down. When it breaks, the enemy stops and stands open. One rule for all, bosses too: `docs/BALANCE-BREAK.md`.
- **The breath before the blow:** every attack begins with one clear pose of the whole body, reached in the first third of the warning and held almost still until the blow, which then takes only a few frames. A Rustling lies flat with its leaves folded back and springs long and thin; a Scrapjaw rears up with its jaw open and one arm drawn back to bite, and squats low and wide with its barrel slid out to fire; a Lampwright leans back and points its staff at whom it throws at, and stands tall with the staff raised before its flash. In the other lands, a Padcroak blows up its throat with its leaf on end before the tongue and presses itself flat with both knees up before it jumps, and a Geodling rears up and cracks open. Cover the pink and it must still be plain who strikes and where to: `node tools/windups.mjs --as=bare,ink`. `tools/checks/breath.mjs` guards it. A Drumlin is pressed down and back against its stiff tail like a spring; a Floeguard lifts its fist straight up, or its shield before a push; a Nightbloom stands tall and open, and bends its petals right back before it snaps shut; a Dunedelver's paws stand out of the sand; a Galewing leans back with its wings spread for a gust, and hangs high with them closed above it for a dive; a Prismsnail rears with its prism raised, or draws in under it.
- **Asleep:** everyone in a fight stands there from the start, a Rustling as a shrub and a Scrapjaw as a wreck. Coming close or striking one wakes its wave.
- **A life before the fight:** one or two groups in each land are busy with something of their own instead of hiding (`life` on a spot in `encounters.ts`, the acts in `src/enemies/lives.ts`): a Scrapjaw holds a cog up to the sky, a Rustling makes a nest and a Lampwright holds its light over it, Padcroaks sing in turn, Drumlins dig and lie on their backs, a Galewing preens, a Prismsnail grazes.
  Their eyes burn a faint gold. 1.4 m before the distance that wakes them they stop and look up, and only when they wake does the light turn pink, so whoever sees it can turn back. For every rule they are asleep like the rest and wake at the same distance. Never the first fight of a land, and only the first wave of a fight.
  A new act is a few seconds long with three or four clear poses: add it to `ACTS`, look with `node tools/lives.mjs`, and turn it (`way`) so the camera, which looks north, sees it from the side.
- **Rustling:** circles just out of reach, then crouches with its leaves bristling and leaps where the circle is painted. It stops following the hero
  0.6 s before it lands, which is the moment to step aside, and is off balance for 0.85 s after. Any hit interrupts it while it circles; once it crouches to leap, only a heavy one does. Against a hero who keeps running, about half of a pack stops following and runs to where they are heading, and some leaps
  aim there too, curves included (`watch` and `ahead`). Changing direction or dodging makes that guess wrong.
- **Scrapjaw:** walks backwards to keep its distance and lobs a shell that leaves mist for three seconds. Below half health, or as an elite, it fires three.
  Close up it bites in a fan, then its jaw is stuck for a second. It never flinches: only a broken balance stops it.
- **Drumlin:** lies in the snow as a ball and rolls straight out of hiding the first time, even while it is being struck. After that it keeps its
  distance, curls up (0.85 s) and rolls down the painted line. Rolled up it takes a third of the damage unless the blow is heavy. It is dizzy for 1.15 s when it misses and 2.1 s when it hits a post, a rock or a big enemy, and takes 40% more then. Lead it into something.
- **Floeguard:** its shield turns blows from the front aside. Go around it, wait until its fist is stuck after the slam (1.7 s), break its balance (light blows on the
  shield hardly count, heavy ones in full), or let a Drumlin roll into it. Whoever keeps hitting the shield is pushed off.
- **Padcroak:** hides in water as a lily pad and hops. Its tongue follows the hero for 0.55 s, shoots 0.4 s later and drags the hero in for a belly flop. A miss leaves the tongue out for 1.4 s.
  It reaches over `low` blockers such as the bridge's parapet, and hops to a better place when it has not seen the hero for 1.5 s.
- **Nightbloom:** shut, it takes an eighth of the damage. It opens to send out two rings (three when hurt or elite). A dodge goes through a ring, and they rise
  outside the sword's reach, so whoever stands close enough to strike is safe; but it snaps shut on whoever is still there 0.85 s after the next warning. Its balance breaks only while it is open, which ends the rings.
- **Ruinbound:** closed, only 60% of a blow gets through. It slams where the circle is painted, then its chest hangs open for 2.1 s and takes 160%. Close beside it, it sweeps in a
  wide fan instead, with no opening after; from 4 m and further it throws a ridge of stone along a lane, with a shorter one. About two full chains break its balance, and its chest falls open then too. An elite slams twice.
- **Lampwright:** everyone within 6 m of it takes half of every blow, shown by a pale pool and a thread from its lantern to each of them (`src/enemies/shelter.ts`, `sheltered` on `Enemy`).
  Any blow puts the light out for 4.5 s, and shelter never covers a Lampwright. It keeps behind the others and backs away, throws three sparks in a row, each where the hero is by then, and
  bursts with light when cornered, after which it stands dark for a moment.
- **Together:** the lamp makes the stone and the pack last, sparks and mortar keep the hero moving, and the Ruinbound stands in the way. Reaching the lamp first is the answer.
- **Turns:** one attacks at a time, two once three are awake, three with six, and blows land at least 0.42 s apart, shells in the air included, so every warning can be read (`turn` in `src/enemies/enemies.ts`; pass it the seconds until each blow lands).
- **Readable:** an awake enemy has a thin light outline; a sleeping one has none, so its disguise holds. Every blow rocks the body, also one too light to interrupt it. The first of a group attacks as soon as it is awake.
- **How hard:** damage, pace and level by map are set for all of them in `src/game/difficulty.ts`, see `docs/BALANCE.md`. Each map starts two levels above the one before.
- **On slopes:** a warning's paint follows the ground under it (`lieOf` in `src/world/telegraph.ts`), at most 0.4 m higher where the ground is broken, so it stays off bodies. Before that, a third of the warnings in the dunes had gaps. Still pick flat, open ground for a fight.
- **Later waves** can't be struck while they sleep and an earlier wave still fights: a greatsword used to fell the next wave before it woke. Before the fight starts, striking any of them still wakes everyone.
- **A quiet moment:** `breath` on an encounter gives so many seconds before its last wave, which then waits until everyone else is beaten. The hero wins back a quarter of full health. Use it once per land, in its hardest fight.
- **Leaving or falling:** those still standing walk home, mend and hide again. After a first fall they mend only half of their wounds, after a second a quarter, later none, so every try counts and nobody is stuck (`SCARS` in `enemies.ts`); if you run, they mend them all. Beaten ones stay beaten. Whoever is left of an earlier wave fights on in the next, and the fight is won when all have fallen. A cleared fight refills one level higher after four minutes with the hero far away (a fall starts the four minutes again, so the way back stays clear), up to two levels above where it began.

- **Prismsnail:** shows a line, then turns its beam toward the hero for two seconds and never back (an elite turns once more). Roll through it, run round
  behind, or stand where rock stops it (after a second without a clear line it comes round). Close up it gathers light and bursts in a circle. After either it droops for 1.7 s. Only one beam shines at a time.
  The beam always comes first, and nothing can break that first one: a quick player used to win without ever seeing it.
- **Geodling:** rears up and crushes a circle, then a ring runs out along the floor. Beaten, it cracks into two halves with a third of its health in all, which lunge along
  a line. If both still stand after about 7 s they run to each other and close up at half health, but only once.
- **Dunedelver:** under the sand only a moving mound and its scarf show where it is, and a blow does a fifth of its damage. Blows still shake its balance there, little while the mound runs, much while the ground trembles. When it breaks it is thrown out and lies open, so a player can wait for the burst or dare to stop it. The ground trembles for 0.78 s and
  stops following the hero after 0.3 s, then it bursts up and shakes off sand for 1.65 s, the moment to strike. An elite bursts three times first.
- **Galewing:** opens with its swoop, then circles at 5 to 6 m. One or two gusts, which hardly hurt but push 2 m or more, into whatever else is there, then it swoops again along a line and lies with its spring run down for 2.1 s. Once its wings are tucked only a broken balance stops it.
- **Animals** leave only a shell or a scarf when beaten. Loose limbs looked grim.

## Elites
An elite is a bigger, tougher version of any enemy with one **power**. The power adds a rule to the fight, and the enemy itself fights as always.
The first word of its name says which, shown over its head for a few seconds when it first turns on the hero; its colour says it from then on.

| Power | Colour | What it does | What to do |
| --- | --- | --- | --- |
| Ringing | Ice blue, a hoop around it | After each of its attacks a ring runs out along the ground | Roll through the ring, or break its balance before the attack lands |
| Smouldering | Crimson | The ground burns for four seconds where it has walked, and glows for half a second first | Don't let it draw a circle around you |
| Brimming | Rose, a bubble that swells | Bursts at three quarters, half and a quarter of its health, and once more after it falls | Stop hitting and back away; don't rush for the loot |
| Tethered | Violet | A burning line ties it to a companion and reaches two metres past both | Fight from the side. Beat the companion: the line snaps back, takes 15% of its health and dazes it for two seconds |
| Drawing | Green, rings running inward | Pulls the hero in for 1.55 s, then crushes a circle around it | Walk against it, or roll out. Breaking its balance ends it, and blows count half as much again meanwhile |

- All numbers are in `POWER` and `TOUGH` at the top of `src/enemies/powers.ts`; which kinds get which powers is in `SUITS` there. Their light is in `src/enemies/elitefx.ts`.
- Plan one with `elite: true` in a fight, and `power: 'ringing'` to choose it. Without a power named, one that suits the kind is picked at random.
- By chance: a fight of level 2 or higher with three or more enemies and without a planned elite has one in its last wave 3 times in 10, and about 2 in 3 when a beaten place has filled again. `enemies.luck = () => 1` turns that off, as `?still` does.
- An elite is not thrown by light blows. It always drops a rare item (12% of those are legendary), and 60% of the time a second, magic or better.
- Powers ask for a turn like any attack, so their blows also land apart from everyone else's.
- `node tools/elites.mjs rustling:ringing scrapjaw:drawing` photographs any pair. Rules: `tools/checks/elites.mjs`.

## Adding fights and enemies
- `lets` on a Fighter decides how much of a blow gets through; below a half it clangs and `hit.turned` is true. `jar` runs when something heavy is rolled into.
- Fights are data: `encounters` on a map, see `src/maps/autumn/encounters.ts`. Keep them out from under trees on the camera's side, where they are hard to see.
- An enemy that appears mid-fight joins through `arena.join(enemy, beside)`; one that is replaced leaves through `vanish()`. What a body leaves behind is `crumble`.
  Hide a part with `body.hide(name)`. Light that keeps hurting is in `src/enemies/beams.ts`.
- A new enemy is a model at `public/models/enemies/<name>.glb`, a class like `src/enemies/rustling.ts` with `think` and `animate`, and a line in `KINDS` in `src/enemies/enemies.ts`.
- The model is a node tree of rigid parts, each with its origin at the joint and unrotated at rest, facing -Y in Blender with its feet at 0. Limbs are named in pairs,
  `leg_x` with `shin_x` or `arm_x` with `hand_x`, slightly bent. `src/enemies/body.ts` merges the parts into one draw call and makes limbs, planted feet and falling apart from the names.
- `node tools/fight.mjs --map=bellfrost --at=x,z` photographs a fight; with `--stats` it only plays it and prints who won and what hurt. 

## Enemies for the other maps
Two for each map, each asking something different of the player, all in play. The table is the idea each one began from.
Colours are chosen against the ground they stand on: warm on snow, violet on sand.

| Enemy | Map | Role | Attack idea | Opening |
| --- | --- | --- | --- | --- |
| Drumlin | Bellfrost | Rolling charger | Curls up, shows its line, rolls straight | Dizzy after hitting a wall or missing |
| Floeguard | Bellfrost | Shield bearer | Stops blows from the front, then a big overhead swing | From behind, or just after the swing |
| Padcroak | Moonwater | Grabber | Tongue drags the hero to it, then a belly flop | Throat swells and glows first; dodge sideways |
| Nightbloom | Moonwater | Armoured bloom | Opens and scatters rings of sparks | Only hurt while open |
| Dunedelver | Golden Reach | Burrower | Moves as a mound, bursts up underfoot | Shaking off sand after it surfaces |
| Galewing | Golden Reach | Flyer | Gusts that shove, then a low swoop | During the swoop, or when its key runs down |
| Prismsnail | Glasswood | Light beam | A slow sweeping beam from its prism | Behind the beam, it turns slowly |
| Geodling | Glasswood | Splitter | Stomps; when beaten each half fights on | The halves are weaker than the whole |

What their models offer beyond ordinary limbs (names are parts in the model):
- **Drumlin:** `ball` is the rolled-up body, centred so it can spin in place of everything else. `shell_1` to `shell_3` can bristle.
- **Floeguard:** `shield` hangs from `hand_l`. Its arms are arms, not front legs, so leave them out of `Feet`. `fx_fist` marks the free fist.
- **Padcroak:** `tongue` is one metre long from the mouth, so stretching it along its length by n makes it n metres; put `tongue_tip` at the end. `pouch` swells.
- **Nightbloom:** `petal_1` to `petal_6` stand open. Turning each by about 58 degrees around its own hinge line, inwards, shuts the flower.
- **Dunedelver:** `arm_*` are digging arms that also carry it, `scarf` can trail.
- **Galewing:** hovers with its feet 0.7 m up. `wing_*` carry `wingtip_*`; `key` turns as it winds down.
- **Prismsnail:** no legs: ripple `neck`, `body` and `tail_1`. `prism` swings to aim, `fx_beam` is where the light leaves it.
- **Geodling:** `half_l` and `half_r` each own two legs and an eye, so either half can carry on alone. `body` is only the glowing core between them.
- `ball`, `tongue` and `tongue_tip` are spare: keep them hidden (scale 0) until needed. They carry `spare: true` in the model file.

## Models
- `tools/blender/enemies_<map>.py` builds the pairs for the other maps straight into `public/models/enemies/`, 7,000 to 10,700 triangles each. `--preview=DIR` shows
  shapes and turned joints in half a minute, without baking. Shared parts are in `tools/blender/jointed.py`.
- `node tools/foes.mjs --map=bellfrost drumlin:2,0 floeguard:4,-1` stands any of them in a real map beside the hero. `tools/blender/sheets.py` renders the concept pictures.
- `tools/blender/enemies.py` models, paints and bakes them to `art/enemies/enemy_<name>.glb`, in full detail and a fixed pose.
- `tools/blender/enemies.py --play` builds the game versions of the Rustling (8,700 triangles), Scrapjaw (15,800), Ruinbound (8,400) and Lampwright (15,500), lighter and divided at the joints listed in `RIG`.
- `tools/blender/concept.py` renders turnarounds, dioramas and the size line-up.
- The size line-up needs the current hero: run `node tools/pose.mjs` with the dev server up, then `concept.py OUT lineup`.
- Keep their paint light: the level has deep shade, and the game camera sees small figures. Load them with
  `patch(material, { hero: true })`, the same option that keeps the hero readable out of the sun.

## Whom an enemy goes for

The hero is not the only one who can be hurt: adventurers and other friends stand on the side `ally` (`Prey` in `src/game/combat.ts`). An enemy looks for someone only between two blows, takes the nearest, and rather the hero. In a subclass `this.arena.hero` is whoever this enemy is after, and `this.arena.prey` is everyone a blow that covers ground can hurt, so a sweep or a puddle must go through all of `prey`.

An enemy with a taste of its own sets `taste`: `likes` weighs each target, `grudge` is how many seconds it stays with whoever struck it. With the hero alone nothing of this changes a fight.
