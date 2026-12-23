# The Gatewarden

An old machine told to keep people safe, still doing it long after everyone left. It wears the stones of the gate it once guarded.
The hero does not destroy it: beaten, it calms down, builds its gate again out of its own armour and holds it open.

## The fight
It stands in the yard at the far west of the autumn map and wakes when the hero comes within 8 m. About two minutes.

| Part | Health | Looks | New |
| --- | --- | --- | --- |
| 1 | 100 to 66% | Stone armour, which softens blows | Hammer slam, claw sweep, thrown stones |
| 2 | 66 to 33% | Armour gone, bare machine | Charge, which always opens this part, and from sword range it backs off 2.4 m first. If it runs into a thrown stone that stayed, or a piece of its own armour, it is dazed and its furnace doors open: it takes half as much again |
| 3 | below 33% | Faster | A stomp that sends out three rings, and a ring after each slam |

- Every blow is marked on the ground first (`src/world/telegraph.ts`). Staying close for long earns a stomp.
- The ground glows for half a second where a ring will start. In sword range the ring itself arrives only 0.4 s after it leaves.
- Rings leave 1.3 s apart because the dodge needs about 1.1 s to recharge. Keep that gap if either changes.
- One blow can't carry it past the end of a part. Each part that ends gives the hero 30 health.
- If the hero falls or walks away it returns to its post and mends. Each fall lowers its full health by 10%, 30% at most (`WORN`), so nobody is stuck here for good.
- Freed, it stays freed until the page is reloaded; that should move to the saved game. It drops six items and unseals the chest behind the gate.

## Connecting to it
`bossEvents` in `src/boss/events.ts` announces `near`, `start`, `phase`, `calm`, `end`, `reset`, `warn` and `blow`, for music, sound and story.
Numbers, lines and places are all in `src/boss/tuning.ts`.

## Changing it
- Model: `tools/blender/gatewarden.py` (`--draft` while iterating). Poses: `src/boss/poses.ts`.
- Look at a move: `node tools/boss.mjs out.jpg slam --part=2`. Balance: `node tools/bossbot.mjs --fights=4 --skill=0.75`.
- The test player needs 0.3 s to react, like a person. Always keep that: one that reacts at once hid that rings could not be dodged in sword range. At skill 1 it won 8 of 8 fights with the glow and 0 of 8 without. No person has tuned it yet.
