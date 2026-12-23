# The Harbourmaster

Boss of Golden Reach, in the round basin at the west end of the walk (`ARENA` in `src/maps/reach/plan.ts`). It is the machine that moored the sky-ships: a tug on six
crab legs, with a captain's cap, a winch, an anchor on a long chain, a pincer and two great fans. The wind once took a ship from it, and since then it
lets nothing leave. Beaten, it is not destroyed. It turns gold, walks to its mooring and lays the anchor down: "All this time, I was the one holding her down."

The fight is optional: no portal, quest or map waits for it. Its loot is the reason to fight it.

## The fight
It wakes when the hero comes within 9 m. Four mooring posts stand round the ground, and they are what the fight is about.

| Part | Health | New |
| --- | --- | --- |
| 1 | 100 to 68% | Throws its anchor in a lane, then pulls itself along the chain. Swings the anchor wide. Snaps its pincer |
| 2 | 68 to 34% | Opens with a gale over the whole ground: only the gold patch behind a post is safe. The swing comes wide, then close. Whirlwinds that curl outward |
| 3 | below 34% | Faster. Opens with whirlwinds. Throws twice in a row. The swing goes wide, close, wide |

- **The chain catches on a post.** Stand so that a post is between you and the anchor: it holds the machine for 4.6 seconds, and it takes half as much again. Then the post is torn out.
- **So every post is worth something twice**: an opening now, or shelter in the next gale. The last post always holds, so a gale can always be survived.
- Too close for a throw, it scuttles away sideways first. Whoever stays under it for about three seconds is stamped at.
- Every blow is marked on the ground first, and each has a sound of its own. The shortest warning is 0.78 s, the pincer in part 3.
- One blow can't carry it past the end of a part. Each part that ends gives the hero 30 health.
- If the hero falls or walks away it returns to its post, mends and sets the posts up again. After a fall a beaten part stays beaten; walking away starts it over.
- Freed, it stays at its mooring, saved with the other finds as `boss/harbour`. It drops six items of level 9, one of them legendary.

How it differs: the Gatewarden is about dodging and hammer blows, the Snuffer about keeping lamps lit. This one is about where you stand.

## Connecting to it
`bossEvents` (`src/boss/events.ts`) announces the same moments as for the Gatewarden, with `boss: 'harbour'`.
Its sounds are made in `tools/sounds/harbour.py` and connected in `src/boss/sounds.ts`. It borrows the Gatewarden's music.

## Changing it
- Numbers, lines and places: `src/boss/harbour/tuning.ts`. Poses and blow times: `poses.ts`. Moves: `harbour.ts`. Posts: `posts.ts`. Whirlwinds: `devils.ts`.
- Model, chain and posts: `tools/blender/harbourmaster.py` (`--draft` while iterating). The scenery's kit `harbour` is a different one.
- Look at a move: `node tools/boss.mjs out.jpg cast --map=reach --part=2`. `snag`, `wake` and `calm` work too, and `--time=night`.
- Rules that must hold: `tools/checks/harbour.mjs`.
- Balance: `node tools/bossbot.mjs --map=reach --gear=3 --rarity=magic`. The test player needs 0.3 s to react, like a person. No person has played it yet.

  In level 3 magic gear it won 6 of 6 at skill 1, in about 170 s, hit only by whirlwinds. At skill 0.75 it won 3 of 7, and lost the last three with 20, 20 and 1% of the boss left.
  In level 3 rare gear it won 3 of 3 at 0.75, in about 70 s. So every blow can be dodged, and a player who misses one in four falls more often than not. Few runs, so read them as rough.

## What it says
The people of Sailrest fled the mist in one of its ships, the wind took it, and the rope broke. Lines are `LINES` in `tuning.ts`; the first meeting and its freeing are scenes,
each once per saved game, in `src/boss/story/harbour.ts`. How that works: docs/BOSS.md.
