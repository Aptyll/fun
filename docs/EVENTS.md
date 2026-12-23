# World events

Now and then something happens in the world by itself. The player may join in or walk on, and adventurers can come too. `src/events/events.ts` decides when, tells
everyone, counts who helped and thanks them. What happens is up to each event: one folder in `src/events/`, one line in `all.ts`, the shape in `event.ts`.

- **When:** the first after about four to five minutes of play, then one every six to nine. One at a time. Never during a boss fight, a scene or an open menu, and none begins while the hero is down.
- **The first hour is quiet:** nothing begins by itself, in any land, until Hearthwick's great lamp burns (`quiet.ts`). `?event=` and O still work.
- **Where:** `place()` picks the start. Ask `ctx.clear(at, radius)` (room to stand) or `ctx.allowed(at, radius)` (only away from portals, people, the boss's yard and the edge). An event never blocks the road or a portal.
- **Helping:** blows on the event's `fighters()` count by themselves. Anything else calls `ctx.helped(who, amount)`. `worth` turns the player's share into a find, which comes down beside them. Other helpers are listed in the `ended` message.
- **Afterwards:** `linger` keeps `update` running once the outcome is known. `end()` must take everything away, and also comes without warning when the map changes.
- **For others:** `events.now` (or null), `events.on('announced' | 'began' | 'ended', ...)`, `events.helped(who, amount)`. `goals()` says what there is to do and which places to avoid.
- **Shaders:** make effects when the event is created, hidden, so the first one does not freeze the picture. No new lights: see docs/PERFORMANCE.md.
- **Try it:** `?event=<id>` begins one a few seconds after the start. With `?debug`, O begins any.
- **The picture:** `view` moves the camera a little and steps it back, for things too big for the usual frame.

## The Wandering Hill

A stone giant with a maple on its back (`src/events/hill/`, model `tools/blender/hill.py`, sounds `tools/sounds/hill.py`). It climbs over the edge of the land, crosses it
from clearing to clearing and goes home the same way, about four minutes in all. It harms nobody until someone strikes one of the pink crystals that hurt it.

- **Crystals:** four on its limbs, then one on its back that can only be reached once the others are gone. Each that breaks puts it on its knees for some seconds, in which it takes half as much again, and gives everyone there some health. It keeps the damage when it is left alone, also when the player falls and comes back.
- **Blows:** a stomp with a ring that starts just outside sword reach, a sweep of the hand (after the first crystal), boulders shaken off its back (after the second, or at anyone far away).
- **Where:** it only fights in a clearing (`room` in `WAYS`, tuning.ts); on the road it just walks on. `WAYS` also decides on which maps it lives: for now the Amber Cliffs. A way needs about 3 m of free ground on either side in a clearing, and an edge without a ledge below it to climb over.
- **Body:** four limbs stand on the ground and step one after another, the body follows them (`body.ts`). A move takes a limb over by setting `held`.
- **Numbers:** `tuning.ts`. Measure with `node tools/hill.mjs [--skill=0.7] [--helpers=3] [--gear=3]`.

## Starfall (`stars/`)

A storm that rolls over any land in about ninety seconds: three swells of stars with a rest after each, then one great star. Numbers are in `plan.ts`.

- Every star is announced for 1.4 s or more, always leaves a way out within a few steps, and is also marked through tree crowns. `tools/checks/stars.mjs` plays whole storms to prove it.
- It is silver and opal and comes slanting from one side; gold and straight from above is the hero's own falling star.
- `light.ts` turns the light of any hour through `sky.event`. The setting for fewer flashes keeps the stars and softens the bursts.
- Look at it: `node tools/storm.mjs --map=reach --at=20,71` (`--calm=1`, `--stand=1`).
