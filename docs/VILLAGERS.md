# Villagers

The people of the villages are animals in clothes. Hooded figures are wanderers: the hero and the adventurers. That is how to tell them apart.

A few have a story, and the rest have one thing a neighbour would miss. What they do says it, not what they say: Nell puts one more loaf on the sill every
morning. Nobody explains what it means.

| Who | What they are | How they move |
| --- | --- | --- |
| **Nell**, at the Loaf | Badger, baker. She stayed when the others were lost. Wears her husband's scarf | Planted and broad, rocks from foot to foot, hands on her apron |
| **Corin**, at the Two Foxes | Fox, lamplighter. Gave the light away because he was asked kindly | Stooped, long careful steps, a tail that hardly dares to move |
| **Posy**, at the Two Foxes | His small daughter. Carries a wooden duck | On her toes, leaning into whatever comes next. Bounces when she runs |
| **Linden**, at the Boot | Hare, postman. Ran first and never knocked | Pulled to one side by his bag, ears half down |
| **Maren** | Hedgehog, old keeper. Gave her hood away and walked on with one small lamp | Small, upright, brisk |
| **Orla** | Ox, smith. The largest hands in the village, and the most careful | Heavy and gentle |
| **Pim** | Mouse, trader. Never sells the last of anything | Quick, a paw on his belly |
| **Hale** | Elk, builds. Lets people hang their lanterns on his antlers | Tall, ducks under doors that are high enough |
| **Nib** | Squirrel, measures and sews, and corrects Hale | Runs, never quite arrives |
| **Moss** | Toad, keeps the Warm Kettle. Hums, badly | Rolls from side to side |
| **Wenna** | Ewe. Everything on her belt belongs to somebody else | Calm, short steps |
| **Bean** | Wenna's youngest. Asks why | Bounces |
| **Thistle** | Goat, old. Complains, and counts heads at every supper | Bent, a hand on the hip |

## Putting one in the world

```ts
const nell = new Villager(PEOPLE.nell, x, z, heading);
scene.add(nell.root);
void nell.arrive();               // fetches the model; until then nothing is drawn
nell.update(dt, hero.pos);        // every frame; scenes leave the hero out
```

| | |
| --- | --- |
| `walkTo(x, z, { run, via, heading })`, `stop()`, `arrived` | Walks in straight lines through `via`. Feet never slide |
| `place(x, z, heading)` | There at once, and done with whatever they were doing |
| `follow({ x, z, heading, pace })` | Something else decides where they are, such as `stepOf` in `src/village/walk.ts`. Call before `update` |
| `turnTo(heading)`, `turnTowards(point)` | The whole body, with small steps |
| `lookAt(point, villager or function)` | Eyes first, then the head. Nothing: they look about, or at a hero close by |
| `mood('plain' \| 'glad' \| 'sad' \| 'worried' \| 'surprised' \| 'listening')` | Lids, brows, mouth, ears, tail and shoulders |
| `gesture(name)` gives `{ length, over }` | Once, on top of everything: `GESTURES` in `poses.ts` |
| `be('stand' \| 'sit' \| 'kneel', seat)` | The body. `seat` is its height in metres; a child's feet hang and swing |
| `work(name)` | The hands, for as long as it takes, also while walking or sitting: `WORKS` in `poses.ts`. `onStrike` hears each blow or stitch |
| `embrace(other)`, `release()` | Face to face, `Villager.closeness(a, b)` apart. The taller kneels to a child and opens both arms; from up to 3 m away the smaller one comes the last steps alone |
| `carry(await thing('duck'), 'under' \| 'both' \| 'hang')`, `drop(object)` | Something carried, upright whatever the hands do: a duck, a lantern, a basket from `things.ts`. Called again it moves to the new place without a jump |
| `new Pair(first, second, await thing('rib'))` | Two people with something long between them, from `pair.ts`. Send the first; the second follows in the same steps |
| `hold(object, joint, at)` | Something fixed to one joint |
| `aside` | Where they look while a talk makes them sad |

Everything moves in `update` and from its own clock, never by a timer, so a scene can stop, slow or skip it.

**A day.** `new Life(who, chores)` sends somebody from one chore to the next, stops for the hero who talks, and nods to one who passes. `change(chores)` gives
them another day, `pause()` lends them to a scene, `settle()` puts them in the middle of one when the hero arrives.

**In Hearthwick.** `src/villagers/hearthwick.ts` holds everybody, once each; nobody makes a second Nell.

- `folkOf(world).people.nell` is the villager for a quest or shop: `talk.add({ who, ... })`, and `hail` to wave the hero over. `src/quests/people.ts` moves them.
- A scene of actors asks `cast('Nell')` as for anyone else and gets her walking (`src/villagers/actor.ts`). One that moves villagers itself uses `folkOf(world).cast('nell')` and `back('nell')`.
- Their days are in `AWAKE` and `ASLEEP`. On the evening the lamp is lit they get up from the long table one after another (`SUPPER_ENDS`), and the last come up the road (`LATER`).
- Before the lamp Nell kneads (`KNEADS`) until somebody has spoken to her: the blows (`nell.onStrike`) are what a stranger hears in the mist. `folkOf(world).listen(seconds)` makes her stop and look up.
- Linden is not at the table. He stands on the south bridge (`OUTSIDE`) until `folkOf(world).letLindenIn()`, then takes the fortieth plate (`HIS_PLACE`). On later visits `src/quests/people.ts` reads `linden.told` or `linden.kept` and he is at home from the start.
- `node tools/hearthwick.mjs [--asleep | --evening]` photographs it and says who gets stuck. `SEAT` is the height of Nib's rope seat at the unfinished house.

**What they cost.** One draw each and no lights. They cast the shadow of a plainer shape at most 6 mm off, 3,000 to 10,000 triangles (`src/render/shade.ts`). Beyond 14 metres from the hero they are posed every other frame, beyond 30 not at all.

## Making one

`tools/blender/villager.py` has the skeleton, eyes, lids, mouth, fur and cloth everybody shares; `nell.py` is a good one to copy.

1. `python nell.py --preview=a.png --face` shows the face in seconds, without it the whole figure. `--turn=150` looks from behind.
2. `python nell.py` bakes it into `public/models/folk/nell.glb` with its joints in `nell.json`. This takes some minutes.
3. Add a line to `PEOPLE` in `src/villagers/people.ts` with a `manner`: how they carry themselves. They should be told apart as black shapes standing still.
4. `node tools/villagers.mjs faces walk gestures poses --who=nell` photographs everything in the running game.

- Big, medium, small shapes; one bright thing each; detail only on face and hands. The camera looks down, so the design is in the top third.
- At rest the upper lid cuts the top of the iris. With the whole iris showing, everybody looks frightened.
- Paint markings and lay the mouth on the finished fur, or it swallows them.
- `tools/checks/villagers.mjs` checks that they walk without sliding, arrive, and can do every gesture.
