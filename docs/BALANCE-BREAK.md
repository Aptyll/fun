# Breaking an enemy's balance

**One rule for everything big: blows wear it down, and when its balance breaks, whatever it was doing stops and it stands open.** Before, each enemy had its own
hidden rule for when a heavy blow stopped it, and bosses had none. The rule is in `src/game/balance.ts`, all numbers in `BREAK` there.

The player sees it as a gold line under the health bar that fills with every blow. Full, there is a gold burst, time hangs for a moment, the enemy sways with a thick gold
outline, and the line runs out with the seconds that are left.

- **How much a blow wears:** the square of its power. The slam that ends a greatsword chain counts about three times the first swing, so finishing a chain matters. Fire that keeps
  burning counts nothing, blows caused by other blows half. An ability can count for more with `wear` in its `Blow`.
- **Daring pays:** a blow on an enemy that is winding up counts half as much again.
- **Being hit costs:** an enemy that lands a blow on the hero gets two fifths of its balance back. Whoever dodges keeps what they have worn down; whoever trades blows starts over.
- **Narrow dodges:** a dodge begun in the last 0.2 s before the blow makes the attacker stumble. It loses a quarter of its balance (`src/hero/payback.ts`). It brings no energy: that is what the passive Close Call is for. Dodging alone never breaks anyone.
- **Pressing on heals:** breaking a balance gives back 5% of full health, beating a small enemy 3%, a big one 5%, an elite 10%.
- **Open:** it takes 30% more damage, unless its own rules say more. Blows don't wear it meanwhile.
- **No standing locks:** each break makes the next one a quarter harder, up to about twice. After three seconds without a blow it finds its feet again (a boss after four, and slowly).
- **Under cover:** `balance.takes` scales what wears off. A Dunedelver under the sand takes 0.4 of it, and 1.1 while the ground trembles (`GRIP`).
- **Not from gear or level:** a stronger hero kills faster but does not break faster, so the rhythm stays the same all the way.

| Who | Takes | Open for |
| --- | --- | --- |
| Rustling, Padcroak, Geodling halves, Lampwright | none: any blow throws them, except in the middle of a leap | |
| Drumlin, Dunedelver, Galewing, Nightbloom, Geodling, Scrapjaw, Floeguard, Prismsnail | 4 to 6, about one full chain | 1.4 to 2 s |
| Ruinbound | 9, about two chains | 2.2 s |
| Elites with a power | 1.8 times that; those of a small kind 8 | the same |
| Bosses | 34, about six chains | 3 s |

**Adding it.** An enemy: `balance: { size, opens }` in its `Nature`, `get firm()` for moments when it can't break, `broken()` for anything else that should end. `stagger()` is only asked about blows
that did not break it; return false for anything too heavy to flinch. A boss: `topple()` plays a clip that lasts `balance.opens`, and `helpless` is true during every long opening, so one never leads straight
into the next.

**Tests.** `tools/checks/balance-break.mjs`. Add a new enemy to its list.
