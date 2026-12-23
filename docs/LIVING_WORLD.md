# The living world

A simulation of people, goods and roads in which villages, traders, hunting packs and adventurers each look after themselves. It lives in `src/living/`, runs without
pictures and is **not connected to the game yet**. It exists to find out whether good stories come out of it by themselves.

Settled by Noah (2026-12-23): a village can go dark again and be won back; people can die for good; the player is a wanderer whose deeds shape the villages and gives no
orders; the economy is felt through people and streets, without a management screen; every player has the same lands and story but other events, people and troubles.
The rest, numbers included, is Claude's choice.

## The rules
One step is a "day", about three minutes of **play**. Nothing moves while the game is closed.

- **Villages** (`village.ts`) make one good and need five. Each is missed in its own way: bread (fear), iron (weak guards), medicine (fever, slow healing), cloth (illness in
  the cold), glass (dim lamps, people stray). Fear makes people keep things back, which makes others go short. After about an hour without something people make do.
- **Traders** (`carts.ts`) decide by themselves what to carry where and whether they dare. Villages give freely to those who once helped them, or because the player helped
  *them* not long ago. They also remember being refused.
- **What lives between the villages** (`wild.ts`): small creatures live on glowmoss, hunters live on small creatures, everything makes way for the Wandering Hill. Hunters look
  at carts and villages only when they are hungry. A pack that eats well and is left alone settles, lets carts by and keeps other packs out. A land where nothing small is left
  is dark at night, and people are afraid to cross it.
- **People** remember what the player did for them, or did not. They pack for a week before they leave, look for those they love, take up the work others left, marry and grow up.
- **Adventurers** (`bots.ts`) follow their own temper. **Calls** (`calls.ts`) are what people ask of the player: more than one wanderer can answer.
- **A lamp** goes out when nobody dares to tend it, never because of an enemy alone. The player can light it again at any time; so can its own people, when glad neighbours
  bring a light over. The last two lamps always hold.
- **Death** is rare. Never the people the story needs (`DEAR` in `cast.ts`), never a child, never an adventurer, never someone the player has not met, never two within three
  hours. The mist loses people and never kills.

Every happening names its causes (`chronicle.ts`), so the game could always answer "why is the smith gone?". Chance depends on the world, the day and the matter
(`chance.ts`), not on a running sequence. So two futures of one world differ only through what was done differently.

## Trying it
```
node tools/living/judge.mjs --check          # the promises above, in about 10 seconds
node tools/living/judge.mjs --worlds=2000    # the table below, about 3 minutes on four cores
node tools/living/tales.mjs --worlds=30 --style=ordinary --with=answered   # chains of cause and effect in plain sentences
```
The simulated players are in `tools/living/players.mjs`. They stand for ways of playing. They are not people and cannot say whether any of this is fun.

## What 2,000 worlds showed (2026-12-23, each played 8 ways for 20 hours)

| | ordinary | answers calls | only fights | favours one village | rushes the story, then strolls | plays the story, then stands still |
| --- | --- | --- | --- | --- | --- | --- |
| plays in which a lamp went out | 1% | under 1% | under 1% | 44% | 98% | 95% |
| time villages were dark | 0% | 0% | 0% | 2% | 8% | 7% |
| notable things an hour | 13.7 | 13.3 | 9.7 | 17.2 | 19.9 | 19.4 |
| of them setbacks | 32% | 32% | 36% | 38% | 51% | 51% |
| raids that broke in | 0.8 | 0.6 | 0 | 4.5 | 10.6 | 10.8 |
| deaths | 0.9 | 0.8 | 0.5 | 1.5 | 2.2 | 2.2 |
| gifts between villages | 22 | 21 | 12 | 27 | 11 | 10 |

- **No ruin.** All five villages were never dark at once. Every dark village can be lit again.
- **Not the same every time.** Two worlds played alike share about 45% of what happens. The way of playing can be guessed from the world it leaves: 58% to 100% right, where chance is 14%.
- **Warnings.** 99% of empty shelves, raids, dark lamps, departures and deaths had an earlier sign on record. A robbed cart, an injury and getting lost need no sign, and often have none.
- **Cost.** About 0.08 ms a step here, once every three minutes. Saved: 24 KB at most.

## What is not good enough yet
1. **Fighting solves too much.** Whoever only fights and listens to nobody has the safest world of all: a little less brave, with half the gifts, but safe.
2. **One decision is hard to feel.** Answering one call or not changes about 55 things in the next three hours, but only about 5 can be followed back to it, and of those about 70% really
   depend on it. The asker's village does better in about 6 of 10 cases. Habits shape a world; single choices mostly do not.
3. **Too many people get lost:** about 18 in 20 hours of ordinary play, nearly all found again. It turns into a chore.
4. **Stories share one shape:** a pack, a robbed cart, someone lost, someone found.
5. **A diligent player hardly ever sees a lamp go out.** It is a consequence of neglect only.
6. **A settled pack must look settled.** Otherwise the player drives off the road's best guard without knowing it.

## Before it joins the game
- "Create the main quest" stores lamps: "won once" for ever, "burns now" switched by this world. "Bring villages back to life" shows a village going dark; it needs a small addition.
- Adventurers: this may move only those who are neither near the player nor in their party. Cast and tempers come from src/adventurers/cast.ts once it exists.
- The lamp caravan takes `{ goods, to, walkers }` and reports how it ended. It cannot be started from here.
