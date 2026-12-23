# The Gatewarden

An old machine that counted every traveller through its gate: two hundred and twelve, all safe. Then Tallow told it to hold the gate shut until he
came back. Forty people knocked that night. It held, they walked back into the mist, and he never came. It wears the stones of its gate and still counts.
The hero does not destroy it: beaten, it calms down, builds its gate again out of its own armour and holds it open.

## The fight
It stands in the yard at the far west of the autumn map and wakes when the hero comes within 8 m. A little over a minute in good gear.

| Part | Health | Looks | New |
| --- | --- | --- | --- |
| 1 | 100 to 66% | Stone armour, which softens blows | Hammer slam, claw sweep, thrown stones |
| 2 | 66 to 33% | Armour gone, bare machine | Charge, which always opens this part, and from sword range it backs off 2.4 m first. If it runs into a thrown stone that stayed, or a piece of its own armour, it is dazed and its furnace doors open: it takes half as much again |
| 3 | below 33% | Faster | A stomp that sends out three rings, and a ring after each slam |

- Every blow is marked on the ground first (`src/world/telegraph.ts`). Staying close for long earns a stomp.
- The ground glows for half a second where a ring will start. In sword range the ring itself arrives only 0.4 s after it leaves.
- Rings leave 1.3 s apart because the dodge needs about 1.1 s to recharge. Keep that gap if either changes.
- One blow can't carry it past the end of a part. Each part that ends gives the hero 30 health.
- If the hero falls it returns to its post and mends, but armour that burst off stays off: a part once beaten stays beaten, and the next try begins there. Each part still has to be beaten in one go. If the hero runs away it starts over. Its health never shrinks: better gear and better dodging are the way through.
- **Someone who is stuck gets help** (`src/boss/patience.ts`): from the third fall on it moves slower, so every warning stands longer, rests longer, and hits softer, a little more with each fall up to the sixth.
  It says so once. The first tries are the same for everybody, and the help ends when it is beaten. It is stored, so leaving to find better gear doesn't lose it. Only this boss has it.
- Freed, it stays freed. It drops six items and unseals the chest behind the gate.

## What it says
Every line is in `LINES` in `src/boss/tuning.ts`, the scenes in `src/boss/story/gatewarden.ts`.

- **First meeting** (26 s, once per saved game): it counts in its sleep, takes the hero's light for Tallow, and stands up when the hero shakes their head. It can't be hurt and
  hurts nobody until the player has the hero back. After that, or when the scene is skipped, it only wakes, with one short line.
- **In the fight** lines stand under its health bar, away from the warnings on the ground. `speak()` waits until nothing is being warned of, and drops a line that waited too long.
- **When the hero falls** it counts one more it has turned back: forty-one, forty-two...
- **Freed** (22 s, once): it builds the gate, hands over the wick of the village lamp and counts again. The rewards drop as the scene ends, or their light would cover it. Skipped, the gate builds itself anyway.

Another boss does the same with `scenes`, `this.s.perform?.(id, scene)` (false: nothing plays, go on without) and `speak()`. Look at one with `node tools/scene.mjs autumn/meet --at=5,12,20 --sheet=3`.

## Connecting to it
`bossEvents` in `src/boss/events.ts` announces `near`, `start`, `phase`, `calm`, `end`, `reset`, `warn` and `blow`, for music, sound and story.
Numbers, lines and places are all in `src/boss/tuning.ts`.

## Changing it
- Model: `tools/blender/gatewarden.py` (`--draft` while iterating). Poses: `src/boss/poses.ts`.
- Look at a move: `node tools/boss.mjs out.jpg slam --part=2`. Balance: `node tools/bossbot.mjs --fights=4 --skill=0.75`.
- The test player needs 0.3 s to react, like a person. Always keep that: one that reacts at once hid that rings could not be dodged in sword range. At skill 1 it won 8 of 8 fights with the glow and 0 of 8 without. No person has tuned it yet.
