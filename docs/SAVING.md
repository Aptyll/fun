# Saved progress

Friends play while the game changes many times a day, so nobody may ever lose progress to an update. Everything that should still be there tomorrow
goes through `src/game/save.ts`, in a section of its own.

```ts
import { read, write } from '../game/save';

const saved = read('garden', STEPS) as { planted?: unknown } | null; // null: a new player
write('garden', { version: STEPS.length, planted });                  // on every change, not at the end
```

What `save.ts` does by itself:
- Keeps every hero's progress apart: the Emberblade's under the plain name, the others' behind their own (`wayfinder:fun.save.gear`). Code never sees the difference.
  Anything about progress stored outside `save.ts` must name its key with `own()` from `src/classes/who.ts`.
- Sections named in `SHARED` there belong to all heroes together (`shared:fun.save.pet`), and a new game with one hero leaves them alone. Only the owlet uses this.
- Keeps each section as it was one change ago, and uses that when the section is damaged. The damaged text stays under `fun.broken.<section>`.
- Writes back fields it was given by a newer version, so a page that was open during an update takes nothing away.
- Lets only the tab opened last store anything. An older tab stops and says so.
- Never throws. In a private window or with storage full, progress lasts for the visit.

Rules for a section:
1. **Never change what a stored name means**, and never use an old name for something new. Adding a field is always fine.
2. **To change the shape**, add a step at the end of `STEPS`. Step n turns version n into version n + 1. Leave the earlier steps alone: someone may come back after months.
3. **Check what you read.** Leave out what makes no sense, one thing at a time, so one bad entry costs nothing else. Keep what you do not know, as `Gear` does with `aside` and `unknown`.
4. **Store a reward and the fact that it was given in the same moment**, before any animation. For items use `loot.owe([...])`: it makes and stores them at once and returns one throw for each.
5. **Store the cause, not the effect.** A finished quest is stored, its health bonus is worked out from that, so it can never count twice.
6. Add a text your version wrote to `tools/checks/saves.mjs`. It must load in every later version.

`npm run check -- rules visits` covers these: `tools/checks/saves.mjs` for single rules, `tools/visits.mjs` for closing the page in a fight and for two tabs.
`node tools/soak.mjs` plays for a long time in fast motion and fails when something keeps growing.
