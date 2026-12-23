# The Thirsty Heron

The boss of Moonwater Gardens, in the mill court at the west end. It is a watering can on legs that once kept the terraces green. The Glare told it to save its
water, so it drinks and never pours. The hero does not destroy it: once beaten it steps into the last pool, pours, and the court flowers.

## The fight

The Gatewarden is about dodging big swings and the Great Snuffer about light. This one is about where you stand. Four millstones lie in the court, two of them
0.54 m high and two 0.35 m.

| Move | Warning | Answer |
| --- | --- | --- |
| Stab | narrow lane, two or three in a row | step aside |
| Wing beat | wide fan in front, when the hero hugs it | roll out or get behind it |
| Jet | slices of a fan, filling in the order the water sweeps | cross it, or stay ahead of it |
| Dive | a circle where the hero stood | lure it onto a millstone: its bill sticks for 4 seconds and it takes half as much again |
| Pour | none, it harms nobody | the court fills with water, look for a dry stone |
| Surge | the whole flood glows, dry stones get a golden ring | stand on a stone |
| Drink | its bill goes under | hit it hard, or it mends. Hit hard enough, it chokes and stands open |

Part 1 is dry. In part 2 (70% health) every stone stays above the flood. In part 3 (36%) the water is deeper and only the tall pair is dry, it dives twice and
the jet comes back. If the hero falls it mends, but a beaten part stays beaten.

## Where things are

- `src/boss/heron/tuning.ts` holds every number and line. `poses.ts` the poses, `body.ts` the body, `spray.ts` the water it throws, `blossom.ts` the flowers at the end.
- `src/maps/moonwater/flood.ts` is the water: its height, who stands dry, how it is drawn and how it warns. The court and its stones are in `plan.ts`.
- Models: `tools/blender/heron.py` and `millstone.py`. Sounds: `tools/sounds/heron.py`. Rules: `tools/checks/heron.mjs`.
- Beaten once, `found.has('boss/heron')` is true and it stays a fountain.

## Trying it

```
node tools/boss.mjs shots/heron.jpg surge --map=moonwater --part=2 --times=1,2.2     # look at one move
node tools/bossbot.mjs --map=moonwater --fights=4 --skill=0.75 --react=0.3 --gear=5   # let a test player fight
```

The water needs 2.2 to 2.3 seconds from the first glow to the blow. The worst spot in the court is 7 m from a tall stone and
the usual one 2.5 m, so a run gets there in time after a 0.3 second reaction. After editing `flood.ts` restart the dev server, or the test player reads an old copy.

## What it says
It watered every garden of Lilybank. When the mist came each terrace shut its own gate, and it was told to save the water. Lines are `LINES` in `tuning.ts`; the first meeting and
its freeing are scenes, each once per saved game, in `src/boss/story/heron.ts`. How that works: docs/BOSS.md. `end` still fires the moment it pours.
