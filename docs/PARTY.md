# Parties

Up to three adventurers can travel with the player. They can ask to come along, the player can ask them, and either side may say no.

![](party.jpg)

| Part | Where |
| --- | --- |
| Rules: asking, answering, joining, leaving, helping up | `src/party/party.ts`, without anything on screen |
| Frames down the left side | `src/party/frames.ts` |
| Card of someone who asks | `src/party/ask.ts` |
| What is stored, and enemies that get tougher | `src/party/index.ts` |
| Inviting and sending off, in the menu that opens on someone (T) | `src/adventurers/index.ts` |
| Frame and faces | `tools/blender/party.py`; the faces come from the pictures `classes.py` makes, those of the adventurers are the same in their own cloth |

**A member is anything that fits `Member`** in `party.ts`. The adventurers of the world do, and a player at another computer could later: nothing in here
asks how someone thinks, only what they answer. The game itself is not online.

## Rules

- **They ask** seldom, when it makes sense. The card waits 20 seconds and nothing stops for it. Y says yes and X no, or the mouse; on a controller the talk
  button says yes, and leaving it alone is a no. One question at a time.
- **The player asks**, they think for a moment and answer for themselves, with a reason the player can guess: too far apart in level, busy, hurt, not in the
  mood. The same answer stands for a minute, so asking again and again is no way to a yes.
- **Members** follow, fight, come along through portals and are there again next time. Resting the mouse on a face shows the button that removes them.
  Everyone else keeps to their own life and never follows the player.
- **Someone who falls** stays down until the player stands beside them for two seconds, or until the fight is over.
- **Enemies choose.** Each goes for whoever seems nearest, and the player seems nearer than anyone else (`src/enemies/prey.ts`; `taste` changes it for one enemy).
  With two or three companions one more may attack at once, but never more at the player. A boss spends at most every third move on a companion
  (`quarry()` in `src/boss/boss.ts`). A blow hurts everybody who stands in its mark.
- **Loot, chests, quests and experience are the player's.** Members take none of it, and tougher enemies bring no more of it: rewards go by `health.worth`.
- **The game stays hard.** Every member adds `DIFFICULTY.party` to the health of enemies and bosses, about what their own blows take away. A fight counts the
  members when it wakes, so sending someone off in the middle changes nothing.

`node tools/same.mjs OLD_FOLDER` proves that fights without a party stay exactly as they were. Look at the frames with `node tools/party.mjs`. The rules are checked by `npm run check -- rules` (`tools/checks/party.mjs`).
