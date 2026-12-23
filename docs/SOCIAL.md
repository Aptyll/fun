# Being together

Names over heads, speech, a small chat, emotes and the menu that opens on someone. Code in `src/social/`, used through `social`.

**Nobody may be mistaken for a real person.** Whoever the game plays has `adventurer: true`, which puts a small lantern by their name. The first
meeting says so in the chat, and asking them gets an honest answer. No line may claim otherwise.

## For whoever moves people

```ts
social.meet(person);                       // came into this map: { id, name, pos, level, adventurer: true, facts?, perform?(emote) }
social.part(person);                       // left it
social.tell(person, 'loot', { item });     // says something about a topic in their own words; null when they stay quiet
social.say(person, 'Exactly this.');       // these words
social.note('Wren joined your party.');    // a plain line in the chat
social.emote(person, 'wave');              // calls person.perform, and tells everyone who listens
social.on('say' | 'emote', ({ from, to, text, topic, emote }) => {});
social.on('attend', ({ person, on }) => {}); // their menu is open: stand still and face the player
social.offer({ id: 'invite', label: 'Invite to party', when: (p) => true, run: (p) => {} }); // a line in everyone's menu
```

- Greetings, answers to typed lines and to emotes happen by themselves for adventurers. A real person (`adventurer: false`) is never spoken for.
- Small talk (`idle`, `weather`, `town`, `fight`, `won`, `loot`) is dropped when others are talking or the same person just spoke, so call it freely.
- Answers about parties take `{ reason }`: `social.tell(p, 'no', { reason: 'busy' })`.
- `new Gestures(hero)` in `src/hero/gestures.ts` plays the same emotes on any figure with the hero's body: `play('sit', 'bench')`, and `update(dt)` before the figure's own update.
- Places to stand or sit: `Haunts` in `src/social/haunts.ts`. `take` claims one, `free` lets go.

## Lines

`src/social/lines.ts`. `COMMON` is for everyone, `OWN` by id. `{item}` is filled from the facts, and a line whose fact is missing is never picked.
Short, clean, kind, no key names. The writer avoids the last seventy lines, so a topic that comes up often needs ten or more.

Pictures: `node tools/social.mjs emotes` and `node tools/social.mjs screen`. Checks: `tools/checks/social.mjs`.
