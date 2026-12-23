# Conversations

People say things in two ways.

- **A bubble over the head**, while the hero walks on: greetings, passing remarks, calls from afar, adventurers, anything said near enemies.
- **The window**, when the player chooses to talk to someone with a story, a question or a task: a living portrait, their words, the hero's answers.

A mark over the head shows from afar who has something to say (a flame over an ember) and who waits for the hero to come back (a flame in a ring).
The two differ in shape, so nobody has to tell colours apart.

## Writing one

Only words, no screen code. Put it beside the character, in `src/folk/`.

```ts
export const NELL: Conversation = {
  start: (m) => (m.has('nell.promise') ? 'again' : 'hello'),
  parts: {
    hello: {
      say: ['You came out of the mist?', { text: 'Then you must have seen him. My Odo.', face: 'worried' }],
      replies: [
        { text: 'What happened here?', to: 'story' },
        { text: 'I will find him.', to: 'thanks', remember: 'nell.promise' },
        { text: 'I saw nobody. I am sorry.', to: 'honest', remember: 'nell.honest' },
      ],
    },
    story: { say: ['The lamp went out, and the mist came in.'], to: 'hello' },
    thanks: { say: ['Then I will bake for two.'], quest: 'wick' },
    honest: { say: ['Thank you for not dressing it up.'] },
    again: { say: ['You came back. You said you would.'] },
  },
};

talk.add({ who: nell, news: () => 'new', begin: () => NELL });
```

| In a part | What it does |
| --- | --- |
| `say` | Pages, one after another. A page is a string, or `{ text, face }` with `glad`, `sad`, `worried`, `surprised` or `plain` |
| `replies` | Up to four answers, shown with the last page. Each has `text`, and may have `to`, `remember`, `when(memory)` and `run()` |
| `to` | The part that follows. Coming back to a part shows only its last page, with the answers already given in a quieter colour |
| `quest`, `yes`, `no` | Shows a task with "Accept" and "Not now", and the parts that follow each. A task under way or done is not offered again |
| `finish` | Shows the task with its reward and "Thank you" |
| `remember` | Kept for good once the part has been heard |
| `run` | Something to do once it has been heard |

- **Memory.** `m.has('nell.promise')` works for everyone, so one villager can speak of what the hero told another. Names are `who.what` and never change, because saves hold them.
- **Tasks** belong to whoever makes them. `talk.task({ id, title, why, aim, reward, taken, done, accept, finish })` makes one known on this map; conversations name its `id`.
- **When things happen.** `run` of an answer that leads on happens at once. Everything else (`accept`, `finish`, `run`) waits until the window is gone, so a scene or a shop can follow. With `yes`, `accept` happens at once.
- **Leaving** (Escape, B, the cross) never accepts anything and never loses anything. A last page without a question counts as heard.
- **Plain lines** still work: `begin: () => ({ lines, then })`. One line with no `then` is a bubble, everything else opens the window.
- **A pause.** `{ pause: 1.2, face: 'sad' }` between two pages: the face changes, nobody speaks, and the talk moves on by itself. A key skips it. A part cannot end on one.
- **A call from afar.** `talk.add({ who, news, begin, calls: { line: 'You there, with the flame!', remember: 'barnaby.called' } })` is a bubble the first time the hero comes within 9 metres (`reach`), once per hero and never into a fight.
- **Who has been helped.** Give the part that thanks the hero `remember: 'nell.helped'`; from then on lines can call them "little ember" instead of "traveller".

## Rules for the words

- Say less. Most talks fit in one or two pages, a question may stay unanswered, and a page may end on a pause. Only what happened and what to do must be plain.
- A page has at most 140 characters, an answer at most 40. At most three pages before the player can answer or the talk ends. `tools/checks/dialogue.mjs` measures what the game's characters say.
- An answer must change the reply, be remembered, or start something. If two lead to the same line, cut one.
- No answer is a trap: none locks a task or a reward away.
- The hero speaks only through these answers, never aloud, and is kind, curious or brave, never cruel.
- No names of keys. No voices.

## While the window is open

It does not open while an enemy is after the hero; the character says so in a bubble. Then the hero stands still, no enemy moves, and the rest of the world goes on.
Click, Enter, Space or the talk key turn the page, 1 to 4 answer, arrows or the walking keys choose. A controller uses its menu buttons.
Someone tapping quickly through the pages cannot answer a question by accident: the first moment after new answers appear is ignored.

Code: `src/talk/conversation.ts` (what is said, no screen), `src/ui/talkwindow.ts` (the window), `src/talk/portrait.ts` (the picture), `src/ui/newsmarks.ts` (the marks), `src/ui/talk.ts` (who speaks when).
A character may place its face in the picture with `portrait: { up, show, turn }` in its look. Pictures: `node tools/talk.mjs [map]`.
