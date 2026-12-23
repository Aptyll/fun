# Story

**Draft, with the ending settled:** Noah chose it on 2026-12-23. Everything else, names included, is still open to change.

> A flame loses nothing by lighting another.

## In short
The Lamp Road was a chain of lamps and gates, built so that nobody would have to travel in the dark. When the violet mist rose, the
road's master grew afraid the light would run out, so he gathered it up and locked it away. The road went dark and its travellers lost
their way. One coal was still alive in the last lamp. It put on its keeper's hood and set out to light the road again.

## Who and what
- **The hero** is that coal: a small, living flame in a crimson hood. Not a ghost, an angel or a chosen one, only the light that was
  left. The hero never speaks. People call them "little ember". At no health the flame burns low and wakes again at the last lit lamp.
- **Maren** kept the last lamp, on the Amber Cliffs. She wrapped the coal in her hood to keep it warm, then walked into the mist with
  a hand lamp to look for the lost. Finding her is the hero's own reason to go on.
- **Barnaby** is an old tortoise and pedlar, the first to find his way out of the mist. Maren pointed him to the road. The lantern on his
  shell is dark until it catches from the hero's flame. His lines live with his quest.
- **The Gatewarden**, the first boss, is a huge and loyal machine at the far west end of the cliffs, with the gate's stone arch across its
  shoulders. Its last order was to let no one pass until it was safe, and nobody came back to say so. Beaten, it kneels, its light turns
  gold and it sets the arch down as an open gate. It is the first proof that the Glare can be undone.
- **The Thirsty Heron**, the boss of Moonwater Gardens, is the machine that once watered the terraces. The Glare told it to save its water, so it drinks
  the pools and never pours. Beaten, it pours again and stands in the last pool as a fountain. See HERON.md.
- **Tallow** is the Master Lampwright, who built the road with great care and then could not bear to see it fail. Tallow's fault is
  fear, not cruelty, and Tallow honestly believes the light is being saved.
- **The mist** hides and confuses. It does not kill. People in it are lost, and come home as lamps are lit, so each place fills with
  friendly faces.
- **The Glare** (hot pink) is what fills a thing made for light when the light is taken away. It blinds where a lamp guides. Beaten
  machines and creatures are freed from it, not killed.
- **The gates** (blue) carry travellers from lamp to lamp. A gate wakes only for someone carrying a living light, which is why the hero
  can use them and nobody else can yet.
- **Gear** was left along the road by travellers, for whoever came after them.

## The road
Each place kept its light alive in its own way, and lost it through fear. The hero gives something back in each.

| Place | What it was | What went wrong | What the hero does | Idea |
| --- | --- | --- | --- | --- |
| Amber Cliffs | Where the road begins, and the last lamp | The lamps died, and the Gatewarden held the road shut | Lights the road lamps, frees the Gatewarden | Hope |
| Bellfrost | A great bell called travellers in from the snow | It was silenced, in case the mist should hear it | Rings it, and the lost start walking home | Courage |
| Moonwater Gardens | Terraces that fed anyone who came | The water was shut in to save it, and the gardens drowned | Opens the gates and lets it run | Generosity |
| Golden Reach | Harbour of a sky-ship that carried families to safety | It turned back for those left behind, and never rose again | Finishes what the crew began | Sacrifice |
| Glasswood | Where lamp glass grows. It catches light from far away | Tallow keeps all the gathered light here | Faces the Great Snuffer, then Tallow | Mercy |

## The ending
The hero breaks the Great Snuffer, the machine that gathers light, but the hoard inside has gone cold: light shut away does not last.
Tallow sees that everything was for nothing. The hero could leave. Instead they give their own flame to the great lamp of Glasswood,
and the hood falls empty.

Then the glass begins to shine. It is catching the light of every lamp the hero lit along the road, and all of it comes back. The hero
wakes, brighter than before. Maren walks out of the mist with the people she found. Tallow is forgiven, and takes the smallest job on
the road: trimming the lamps.

## Tone
- Clean, warm and hopeful, with room for a joke. Danger is real; cruelty and gore are not shown.
- Hope, courage, generosity, sacrifice and mercy come through what people do. Nobody explains the lesson.
- God and Scripture are never a spell, a power-up or a joke. The hero gives everything and is restored, which may remind players of a
  greater story, but the hero is not a stand-in for Christ, and nobody in the game worships the hero, the light or the lamps.
- Lamps, bells and gates are good workmanship, not holy objects. No temples, idols, rituals, curses, fortune-telling or magic words.
- Few words. A line on screen is one short sentence, or two very short ones. If the world can show it, cut the line.

## In the game
- `src/story/lines.ts` holds every story line outside conversations and fights. Change the wording there.
- `src/scenes/opening.ts` and `src/scenes/ending.ts` stage the opening and the ending (`docs/SCENES.md`). Each plays by itself once.
- `src/ui/caption.ts` shows a place's line low on the screen on the first visit, without stopping play. Add `?story` to the address to see
  everything again.
- A new map only needs its `name` in `PLACES`. A missing one shows nothing.
- The ending follows the last fight (`docs/SNUFFER.md`). A player who leaves before it plays gets it on walking up to the great lamp.
