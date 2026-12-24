# Villagers

The people of the villages are people: storybook ones, with large heads, large hands and faces that can be read from the play camera. Nobody among them wears a hood. Hooded figures
are wanderers: the hero and the adventurers. That is how to tell them apart. The foxes, the hare and the loaf over their doors are family signs, not portraits.

A few have a story, and the rest have one thing a neighbour would miss. What they do says it, not what they say: Nell puts one more loaf on the sill every
morning. Nobody explains what it means.

| Who | What they are | How they move |
| --- | --- | --- |
| **Nell**, at the Loaf | The baker, in her fifties, round and strong. She stayed when the others were lost. Wears her husband's scarf | Planted and broad, rocks from foot to foot, hands on her apron |
| **Corin**, at the Two Foxes | The lamplighter, thin, red-haired, unshaven. Gave the light away because he was asked kindly | Stooped, long careful steps, eyes on the ground |
| **Posy**, at the Two Foxes | His small daughter, red tufts and a yellow coat. Carries a wooden duck | On her toes, leaning into whatever comes next. Bounces when she runs |
| **Linden**, at the Boot | The postman, all legs, a letter in the band of his cap. Ran first and never knocked | Pulled to one side by his bag |
| **Maren** | The old keeper, white-haired. Gave her hood away and walked on with one small lamp | Small, upright, brisk |
| **Orla** | The smith. The largest hands in the village, and the most careful | Heavy and gentle |
| **Pim** | The trader, small and round-faced, with a proud moustache. Never sells the last of anything | Quick, a hand on his belly |
| **Hale** | The builder. Lets people hang their lanterns on the frame he carries on his back | Tall, ducks under doors that are high enough |
| **Nib** | Tiny, measures and sews, and corrects Hale | Runs, never quite arrives |
| **Moss** | Round, bald, keeps the Warm Kettle. Hums, badly | Rolls from side to side |
| **Wenna** | Soft, with a cloud of white curls. Everything on her belt belongs to somebody else | Calm, short steps |
| **Bean** | Wenna's youngest. Asks why | Bounces |
| **Thistle** | Old, bent, a long thin beard. Complains, and counts heads at every supper | Bent, a hand on the hip |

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
| `mood('plain' \| 'warm' \| 'glad' \| 'sad' \| 'worried' \| 'surprised' \| 'listening')` | Lids, brows, mouth and shoulders |
| `gesture(name)` gives `{ length, over }` | Once, on top of everything: `GESTURES` in `poses.ts` |
| `be('stand' \| 'sit' \| 'kneel', seat)` | The body. `seat` is its height in metres; a child's feet hang and swing |
| `work(name)` | The hands, for as long as it takes, also while walking or sitting: `WORKS` in `poses.ts`. `onStrike` hears each blow or stitch |
| `embrace(other)`, `release()` | Face to face, `Villager.closeness(a, b)` apart. The taller kneels to a child and opens both arms; from up to 3 m away the smaller one comes the last steps alone |
| `carry(await thing('duck'), 'under' \| 'both' \| 'hang')`, `drop(object)` | Something carried, upright whatever the hands do: a duck, a lantern, a basket from `things.ts`. A `letter`, `broom`, `bowl` and `cord` are made in code there and cost no download; `'broom'` is a hold of its own. Called again it moves to the new place without a jump |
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

**What they cost.** One draw each and no lights. They cast the shadow of a plainer shape at most 1 cm off, 1,500 to 5,000 triangles (`src/render/shade.ts`). Beyond 14 metres from the hero they are posed every other frame, beyond 30 not at all.

## Making one

Everything is in `tools/blender/`, in layers: `face.py` is a head as one blended volume, described by some fifty numbers; `human.py` gives it a skin, eyes, hair, hands and a skeleton;
`heads.py` holds everybody's face (`FACES`), complexion (`SKIN`) and hair; `wardrobe.py` cuts clothes from the body they are worn on. A person is one function on top of that:
`nell.py`, `corin.py` (and Posy), `linden.py`, `maren.py`, `keepers.py` (Orla, Pim), `neighbours.py` (six more), `roadfolk.py` (Barnaby and the four of the later lands).
What people hold upright, such as lanterns and crooks, is in `lights.py`. The travellers of the lamp caravan (`caravanfolk.py`) use the same heads on stiff bodies.

1. Begin with the face. `python nell.py --preview=a.png --face` shows it in a minute or so, without `--face` the whole figure. `--turn=150` looks from behind.
2. `python nell.py` bakes it into `public/models/folk/nell.glb` with its joints in `nell.json`, in about three minutes.
3. Add a line to `PEOPLE` in `src/villagers/people.ts` with a `manner`: how they carry themselves. They should be told apart as black shapes standing still.
4. `node tools/villagers.mjs faces walk gestures poses --who=nell` photographs everything in the running game.

- Big, medium, small shapes; one bright thing each; detail only on face and hands. The camera looks down, so the design is in the top third.
- What makes a face a person's: two sides that differ a little (`bend`), a nose of its own, lids that cut the top of the iris, brows with weight. Even, smooth and wide-eyed is a doll.
- Skin is never one colour: nose, cheeks, ears and knuckles are redder, the eye sockets darker.
- A scarf in the colour of its wearer's skin looks like bare skin from the play camera.
- `Villager` finds the face by itself (`likeness`), so talk windows need no numbers.
- `tools/checks/villagers.mjs` checks that they walk without sliding, arrive, and can do every gesture; that they walk upright, kneel on the ground, and no elbow snaps round.
- `src/villagers/body.ts` measures each model when it loads (toes, knees, belly) and keeps poses out of it: a kneeling toe rests on the ground, and hands go round a belly. So write a pose for a slim person and look at Moss.
