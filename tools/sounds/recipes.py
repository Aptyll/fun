"""What every sound is made of. A recipe returns one mono take; `k` is the number of the take, so takes really differ.

Tones are in D major, the key both pieces of music share. Loot uses the rising call of the score: A, D, E.
"""
import numpy as np

from kit import (SR, air, band, bell, bend, cut, high, late, low, mix, motor, room, skip, src, swell, thump, tilt)

A4, D5, E5, FS5, A5, B5, D6, E6, FS6, A6, D7 = 69, 74, 76, 78, 81, 83, 86, 88, 90, 93, 98

SOUNDS = {}


def sound(name, takes=1, level=-20, **play):
    """level: loudness in LUFS of the loudest 100 ms. play: how the game may use it, see src/audio/sounds.ts."""
    def add(fn):
        SOUNDS[name] = dict(fn=fn, takes=takes, level=level, **play)
        return fn
    return add


# ---------------------------------------------------------------- sword through air
@sound('swing.light', 4, -25, spread=.06, most=3)
def _(k):
    a = src(['sword-swing', 'whoosh-blade', 'swish-blade', 'swing-blade'][k])
    return mix(low(bend(a, [-4, -3, -5, -4][k]), 3500), late(.01, .2 * air(.20, 700, 260, k)))


@sound('swing.heavy', 3, -22, spread=.05, most=2)
def _(k):
    return mix(bend(skip(src(['whoosh_fast-heavy', 'whoosh_fast-sleeve', 'whoosh_fast-heavy'][k]), .045), [-1, -4, -3][k]),
               .5 * bend(skip(src(['swing-heavy', 'sword-swing', 'swing-blade'][k]), [.05, 0, .02][k]), -5), .4 * air(.36, 700, 180, k + 9))


@sound('swing.spin', 2, -22, spread=.04, most=1)
def _(k):  # two passes of the blade, matching the spin's two blows
    a, b = src('whoosh-blade'), src('sword-swing')
    return mix(bend(a, -4 - k), late(.24, bend(b, -5 - k)), .55 * air(.62, 600, 260, k + 20), .4 * bend(src('whoosh_fast-sleeve'), -3))


# ---------------------------------------------------------------- blows, by what is struck
def body(k):
    """The weight under every blow, so all materials land equally hard."""
    return mix(.42 * thump(170 - 8 * k, 62, .11), .30 * high(low(src('hit-punch'), 1400), 120))


@sound('hit.metal', 4, -17, spread=.05, most=4, gap=.045)
def _(k):
    clang = [mix(src('hit-metal'), .3 * bend(src('anvil-strike'), -7)), mix(bend(src('hit-metal'), -3), .45 * skip(src('clash-sword'), .035)),
             mix(.8 * bend(skip(src('metal-drop'), .085), -5), .5 * src('shield-block')), mix(bend(src('hit-metal'), 2), .35 * bend(src('anvil-strike'), -12))][k]
    return room(mix(.8 * cut(tilt(clang, -2), .42), .7 * body(k)), .10)


@sound('hit.stone', 4, -17, spread=.06, most=4, gap=.045)
def _(k):
    chip = [src('land-concrete'), src('step-stone'), bend(src('land-concrete'), 3), cut(bend(src('step-tile'), -5), .12)][k]
    return room(mix(.8 * low(chip, 3000), .8 * cut(low(high(src('break-rock'), 180), 2600), .3), .9 * body(k)), .10)


@sound('hit.leaf', 4, -18, spread=.07, most=4, gap=.045)
def _(k):  # leaf and root creatures: a woody knock, with only a breath of leaves
    return mix(.9 * bend(src('hit-wood'), [-2, -5, 0, -3][k]), .16 * low(cut(skip(src('step-leaves'), .03 + .1 * k), .2), 2600), .9 * body(k))


@sound('hit.wood', 3, -19, spread=.06, most=3, gap=.045)
def _(k):
    return mix(bend(src('hit-wood'), [0, -3, -5][k]), .4 * bend(src('knock-wood'), -4 + k), .6 * body(k))


@sound('hit.clay', 3, -20, spread=.06, most=3, gap=.045)
def _(k):
    return mix(.6 * bend(src('tock-wood'), 2 - 2 * k), .4 * cut(low(bend(src('plate-ceramic'), -6 - 2 * k), 6000), .2), .4 * body(k))


@sound('hit.ember', 4, -18, spread=.06, most=3, gap=.045)
def _(k):  # the hero's own kind: a padded blow with a puff of flame
    return mix(.8 * bend(src('punch-body'), [0, -2, 1, 2][k]), .5 * low(cut(skip(src('fire-whoosh'), .3 + .05 * k), .28), 1800), .7 * body(k))


@sound('hit.arcane', 4, -18, spread=.03, most=3, gap=.045)
def _(k):
    n = [D6, A5, E6, B5][k]
    return room(mix(.42 * bell('crotales', n + 12, .5), .34 * bell('celesta', n, .5), .5 * cut(low(high(src('break-glass'), 1500), 6500), .25), .8 * body(k)), .16)


@sound('hit.heavy', 3, -15, spread=.05, most=2, gap=.06)
def _(k):  # added under a strong or last blow, whatever the material
    return room(mix(.7 * thump(130 - 9 * k, 46, .22), 1.6 * high(low(cut(src(['impact-metal', 'impact-punch', 'break-rock'][k]), .4), 2200), 160), .7 * src('hit-punch'), .4 * src('hit-slap')), .12)


@sound('hit.crit', 3, -20, spread=.03, most=2, gap=.06)
def _(k):  # a clear note on top of a critical blow
    return room(mix(.25 * low(skip(src('clash-sword'), .035), 3500), .5 * bell('hand_bell', [A5, D6, FS5][k], .5), .25 * bell('celesta', [A5, D6, FS5][k] + 12, .4)), .14)


# ---------------------------------------------------------------- things coming apart
@sound('break.stone', 2, -17, spread=.06, most=3, gap=.08)
def _(k):
    return room(mix(.35 * low(src('break-rock'), 140), 2 * low(high(bend(src('break-rock'), -3 - 2 * k), 130), 2400), late(.13, .4 * low(src('land-concrete'), 2200)), late(.24, .3 * low(bend(src('land-concrete'), 4), 2200)), .5 * body(k)), .12)


@sound('break.metal', 2, -17, spread=.05, most=3, gap=.08)
def _(k):
    return room(mix(.6 * bend(src('hit-metal'), -7 - 2 * k), late(.03, .5 * bend(skip(src('metal-drop'), .08), -4 + 3 * k)), .4 * cut(low(src('impact-metal'), 3500), .8), .5 * body(k)), .14)


@sound('break.wood', 2, -17, spread=.06, most=3, gap=.08)
def _(k):
    return room(mix(bend(src('break-crate'), -2 * k), late(.09, .4 * bend(src('hit-wood'), -4)), .3 * cut(src('step-twigs'), .5), .5 * body(k)), .10)


@sound('break.leaf', 2, -18, spread=.07, most=3, gap=.08)
def _(k):  # roots give way, then it settles
    return mix(.8 * low(bend(src('break-crate'), -2 - 3 * k), 3000), .28 * low(cut(src('step-leaves'), .5), 2200), late(.12, .4 * bend(src('hit-wood'), -6)), .7 * body(k))


@sound('break.arcane', 2, -18, spread=.03, most=2, gap=.08)
def _(k):
    notes = [(D7, A6, E6, D6), (E6 + 12, B5 + 12, A6, E6)][k]
    return room(mix(.5 * low(src('break-glass'), 7000), *[late(.05 * i, .3 * bell('crotales', n, .6)) for i, n in enumerate(notes)], .6 * body(k)), .2)


@sound('break.pot', 2, -18, spread=.08, most=3, gap=.08)
def _(k):
    return room(mix(.8 * cut(low(bend(src('plate-break'), -10 - 3 * k), 3200), .9), .5 * bend(src('tock-wood'), -5), .8 * thump(220, 110, .08)), .08)


# ---------------------------------------------------------------- the hero's body
@sound('slam', 2, -15, spread=.04, most=1)
def _(k):
    return room(mix(.6 * thump(130, 44, .28), 2.2 * cut(high(low(src('break-rock'), 5000), 140), .6), .8 * cut(skip(high(low(src('impact-slam'), 3000), 120), .1), .3)), .16)


@sound('wave', 2, -19, spread=.04, most=2)
def _(k):  # a sheet of embers rolling away from the blade
    return room(mix(low(bend(skip(src('fire-whoosh'), .16), 1 + 2 * k), 2600), .5 * thump(140, 60, .2), .18 * bell('harp', D5, .9)), .14)


@sound('dodge', 3, -25, spread=.06, most=2)
def _(k):
    return mix(bend(skip(src(['whoosh-cloth', 'swipe-cloth', 'whoosh-cloth'][k]), [.13, .06, .13][k]), [-1, 0, -4][k]), .5 * low(skip(src('dash-air'), .07), 5000), .35 * cut(high(skip(src('cloth-rustle'), .1), 900), .35))


@sound('land', 3, -26, spread=.07, most=2)
def _(k):
    return mix(.7 * bend(src('land-soft'), -3 + k), .3 * skip(src('leather-grab'), .05), .5 * thump(110, 55, .09))


@sound('hurt', 3, -18, spread=.05, most=1, gap=.15)
def _(k):  # felt rather than voiced: a blow through cloth, no cry
    return mix(bend(src('hurt-thud'), -k), .35 * cut(skip(src('cloth-rustle'), .06), .24), .5 * thump(130, 52, .16))


@sound('fall', 1, -19, most=1)
def _(k):
    low_bell = late(.5, .30 * bell('celesta', A4 - 12, 2.2)) , late(.85, .30 * bell('celesta', E5 - 24, 2.4))
    return room(mix(late(.05, .5 * src('cloth-rustle')), late(.95, bend(src('land-heavy'), 2)), late(.97, .5 * src('bag-drop')), *low_bell), .2)


@sound('rise', 1, -22, most=1)
def _(k):
    return room(mix(.35 * src('cloth-rustle'), *[late(.25 + .16 * i, .4 * bell('harp', n - 12, 1.8)) for i, n in enumerate((A4, D5, E5, A5))]), .25)


@sound('heal', 2, -22, spread=0, most=2, gap=.25)
def _(k):
    run = [(D5, FS5, A5, D6), (A4, D5, E5, A5)][k]
    return room(mix(*[late(.075 * i, .4 * bell('harp', n, 1.3)) for i, n in enumerate(run)], *[late(.075 * i, .22 * bell('celesta', n + 12, 1.1)) for i, n in enumerate(run)], .25 * cut(src('heal-glow'), 1.1)), .28)


# ---------------------------------------------------------------- footsteps, by ground
@sound('step.stone', 5, -33, spread=.05, most=3)
def _(k):
    a = [src('step-stone'), bend(src('step-stone'), -2), bend(src('step-stone'), 2), cut(bend(src('step-tile'), 1), .15), bend(src('step-stone'), -4)][k]
    return mix(cut(low(a, 4200), .18), .25 * cut(skip(src('step-gravel'), .004 * k), .1), .3 * thump(140, 80, .04))


@sound('step.grass', 5, -36, spread=.08, most=3)
def _(k):  # a soft footfall on turf. Leaves are only hinted at: it is heard four times a second, all game long
    return mix(.8 * low(bend(src('step-lawn'), [0, -2, 1, -3, 2][k]), 1100), .5 * low(bend(src('land-soft'), -2 + k), 900), .16 * low(cut(bend(src('step-grass'), -4 + k), .14), 2200), .3 * thump(120, 70, .05))


@sound('step.metal', 4, -34, spread=.05, most=3)
def _(k):
    return mix(cut(bend(src('step-metal'), [0, -2, 2, -4][k]), .22), .3 * low(src('step-stone'), 3000))


@sound('step.snow', 5, -35, spread=.07, most=3)
def _(k): return mix(.8 * low(bend(src('step-snow'), [-3, -5, -2, -1, -6][k]), 1900), .4 * low(bend(src('land-soft'), -3 + k), 800), .25 * thump(110, 65, .05))


@sound('step.sand', 5, -36, spread=.08, most=3)
def _(k): return mix(.6 * low(bend(src('step-lawn'), -4 + k), 900), .35 * cut(band(skip(src('step-powder'), .19 + .07 * k), 200, 1500), .18), .3 * thump(105, 62, .05))


@sound('step.wood', 4, -33, spread=.05, most=3)
def _(k):
    return mix(bend(cut(src(['step-floorboard', 'step-wood', 'step-floorboard', 'step-wood'][k]), .3), [0, 1, -2, 3][k]), .3 * low(src('step-stone'), 3500))


# ---------------------------------------------------------------- loot: more notes and more shine as it gets rarer
def tune(notes, gap, inst='celesta', ring=1.2, amp=.4):
    return mix(*[late(gap * i, amp * bell(inst, n, ring)) for i, n in enumerate(notes)])


@sound('loot.toss', 2, -29, spread=.08, most=3, gap=.05)
def _(k):
    return mix(bend(src('swish-soft'), -2 + 3 * k), .2 * cut(src('coin-soft'), .2))


@sound('loot.land.common', 3, -27, spread=.06, most=3, gap=.04)
def _(k):
    return mix(bend(skip(src('metal-drop'), .085), -3 + 2 * k), .4 * low(src('land-soft'), 2500), .2 * src('belt-buckle'))


@sound('loot.land.magic', 1, -23, most=2, gap=.05)
def _(k):
    return room(mix(.5 * skip(src('metal-drop'), .085), late(.03, tune((A5, D6), .07))), .28)


@sound('loot.land.rare', 1, -21, most=2, gap=.05)
def _(k):
    return room(mix(.45 * skip(src('metal-drop'), .085), late(.03, tune((A5, D6, E6), .075)), late(.10, .22 * bell('hand_bell', D5, 1.8)), .3 * src('shine-glint')), .34)


@sound('loot.land.legendary', 1, -18, most=1)
def _(k):  # a low bloom, the score's call on bells and harp, then a held shine
    call = late(.14, mix(tune((A5, D6, E6, A6), .13, 'celesta', 2.2, .42), tune((A4, D5, E5, A5), .13, 'harp', 2.4, .38)))
    return room(mix(.6 * thump(100, 40, .4), .4 * skip(src('metal-drop'), .085), call, late(.66, .20 * bell('hand_bell', D5, 2.6)), late(.66, .12 * bell('glockenspiel', D7, 2.0)), late(.5, .10 * cut(skip(src('sparkle-magic'), 1.25), 1.6))), .42)


@sound('loot.take.common', 3, -26, spread=.05, most=2, gap=.05)
def _(k):
    return mix(.5 * low(skip(src('leather-grab'), .05), 1800), .6 * bend(src('tock-wood'), -2 + 2 * k), .4 * bell('kalimba', D5, .35))


def taken(notes, ring, wet):
    return room(mix(.5 * skip(src('leather-grab'), .05), tune(notes, .055, 'kalimba', .8, .45), tune([n + 12 for n in notes], .055, 'celesta', ring, .22)), wet)


@sound('loot.take.magic', 1, -23, most=2, gap=.05)
def _(k): return taken((D5, A5), .8, .2)


@sound('loot.take.rare', 1, -22, most=2, gap=.05)
def _(k): return taken((D5, A5, D6), 1.1, .28)


@sound('loot.take.legendary', 1, -19, most=1)
def _(k): return taken((A4, D5, E5, A5, D6), 1.8, .36)


@sound('loot.gold', 3, -25, spread=.05, most=3, gap=.05)
def _(k):  # two or three heavy coins, not a shower of thin ones
    return mix(*[late(.055 * i, g * low(cut(bend(src('coin-soft'), -5 - 2 * ((i + k) % 3)), .3), 4000)) for i, g in enumerate((.8, .6, .45)[:2 + k % 2])], .22 * bell('kalimba', [A5, B5, D6][k], .4))


@sound('chest.open', 1, -21, most=1)
def _(k):
    return room(mix(skip(src('chest-open'), .3), .35 * src('lock-latch'), late(.12, .6 * tune((D5, A5, D6), .09, 'harp', 1.4, .4))), .22)


@sound('chest.creak', 2, -26, spread=.05, most=1)
def _(k):  # the lid strains for 0.4 s before it flies up
    return mix(cut(bend(src('door-creak'), 2 + 2 * k), .45), .5 * bend(src('knock-wood'), -3), late(.2, .4 * bend(src('knock-wood'), -1 - k)))


@sound('chest.shut', 2, -24, spread=.05, most=1, gap=.2)
def _(k):
    return mix(cut(low(bend(src('chain-rattle'), k), 7000), .35), .7 * bend(src('hit-wood'), -5 + k), late(.11, .5 * bend(src('hit-wood'), -6 + k)))


# ---------------------------------------------------------------- puzzles, tuned to the call that opens Amber Road
@sound('puzzle.bell', 1, -20, most=4, gap=.05)
def _(k):  # A; the game raises it to D and E
    return room(mix(.6 * bell('hand_bell', A4, 3.2), .10 * bell('hand_bell', A4 + 12, 1.6), .15 * src('tick-metal')), .3)


@sound('puzzle.lantern', 1, -24, most=3, gap=.05)
def _(k):
    return room(mix(.6 * cut(bend(skip(src('fire-whoosh'), .2), 5), .6), .4 * bell('kalimba', A4, 1.0), .2 * bell('celesta', A5, 1.0)), .22)


@sound('puzzle.wrong', 1, -25, most=1)
def _(k): return room(mix(.5 * bell('kalimba', A4 - 7, .6), late(.13, .5 * bell('kalimba', A4 - 10, .8))), .15)


@sound('puzzle.out', 1, -30, most=3, spread=.05)
def _(k): return low(cut(src('blow-puff'), .35), 5000)


@sound('puzzle.solved', 1, -20, most=1)
def _(k): return room(mix(tune((A4, D5, E5, A5, D6), .11, 'harp', 2.0, .4), late(.44, tune((D6, FS6), .11, 'celesta', 1.8, .3)), late(.44, .2 * bell('hand_bell', D5, 2.4))), .36)


# ---------------------------------------------------------------- learned abilities: Ember guard and Falling star
@sound('guard.raise', 2, -21, spread=.03, most=1)
def _(k):  # the blade comes up and fire stands around it
    return mix(.8 * swell(cut(low(skip(src('fire-whoosh'), .15), 2400), .8), .22), .25 * bell('hand_bell', D5, .6), .4 * thump(150, 80, .1))


@sound('guard.catch', 2, -14, spread=.02, most=1)
def _(k):  # the reward: a clean ring of steel, then the fire leaps out
    return room(mix(1.0 * cut(bend(src('impact-metal'), 3 + k), .5), .8 * bell('hand_bell', A5, 1.1), .55 * bell('hand_bell', D6, 1.1), .6 * thump(160, 60, .16), late(.05, .9 * cut(low(skip(src('fire-whoosh'), .3), 5200), .7))), .12)


@sound('guard.again', 2, -19, spread=.04, most=1, gap=.1)
def _(k): return mix(.8 * cut(bend(src('impact-metal'), 6 + 2 * k), .3), .6 * bell('hand_bell', D6, .6), .5 * cut(low(skip(src('fire-whoosh'), .3), 4200), .4))


@sound('star.call', 1, -22, most=1)
def _(k): return mix(*[late(.06 * i, .5 * bell('harp', n, 1.0)) for i, n in enumerate((D5, A5, D6))], .2 * air(.35, 400, 1200, 164))


@sound('star.fall', 2, -20, spread=0, most=3, near=12)
def _(k):  # 0.85 s, the time it takes to come down: it grows and sinks until it lands
    n = int(.85 * SR)
    t = np.linspace(0, 1, n)
    turn = np.cumsum(880 * (.3 ** t)) / SR
    tone = np.sin(2 * np.pi * turn) + .3 * np.sin(4 * np.pi * turn)
    return mix(.22 * swell(tone, .96), .9 * swell(cut(low(np.tile(src('fire-large'), 2), 2400), 2.0)[:n], .96), .3 * swell(air(.85, 1300, 300, 165 + k), .94))


@sound('star.draw', 1, -24, most=1, near=12)
def _(k):  # hollow notes that come closer together as the pull tightens
    def turn(i):
        t = np.linspace(0, 1, int(.26 * SR))
        at = 2 * np.pi * np.cumsum((200 + 26 * i) * (1 + .4 * t)) / SR
        return (np.sin(at) + .4 * np.sin(3 * at)) * np.sin(np.pi * t) ** 1.5
    return mix(*[late(.85 * (i / 6) ** .7, (.25 + .06 * i) * turn(i)) for i in range(6)], .06 * air(1.0, 300, 900, 170))


@sound('star.land', 2, -12, spread=.03, most=1, near=12)
def _(k):
    return room(mix(.9 * thump(120, 34, .42), .6 * cut(low(high(src('impact-blast'), 120), 2200), .8), .6 * low(high(src('break-rock'), 200), 1800), late(.04, .7 * low(skip(src('fire-whoosh'), .3), 3500)), late(.06, .4 * bell('hand_bell', D5, 1.4))), .16)


@sound('star.small', 3, -18, spread=.06, most=3, gap=.05, near=12)
def _(k): return room(mix(.7 * thump(170, 65, .16), .2 * cut(low(high(bend(src('impact-blast'), 2 + k), 200), 1500), .3), .35 * bell('hand_bell', (D6, FS6, A6)[k], .6)), .08)


@sound('watch.set', 2, -20, spread=.03, most=1)
def _(k):  # an iron bowl on three legs comes down, and its fire stands up
    iron = low(cut(bend(src('pot_lid-set'), -9 + k), .5), 1400)
    return room(mix(.6 * thump(140, 62, .16), .5 * iron, late(.03, .4 * iron), late(.06, .9 * swell(cut(low(skip(src('fire-whoosh'), .15), 1500), .9), .2)), late(.08, .3 * bell('vibraphone', D5 - 12, 1.2))), .12)


@sound('watch.flare', 4, -24, spread=.05, most=2, gap=.12)
def _(k):  # it answers a blow, up to three times a second: a short low breath, never a stroke of its own
    return room(mix(.8 * swell(cut(low(skip(src('fire-whoosh'), .15 + .06 * k), 1100), .34), .16), .45 * thump(150 + 8 * k, 74, .1), .12 * bell('vibraphone', (D5 - 12, A4, D5 - 12, FS6 - 24)[k], .5)), .08)


@sound('watch.out', 2, -24, spread=.04, most=1, gap=.2)
def _(k):  # its time is over: the fire sinks into the coals, the iron ticks once
    return room(mix(.8 * swell(cut(low(skip(src('fire-whoosh'), .3), 700), .9), .08), late(.45, .16 * low(cut(bend(src('pot_lid-set'), -4 + k), .25), 1600))), .12)


@sound('watch.home', 2, -19, spread=.03, most=1, near=12)
def _(k):  # the fire leaves its bowl and rushes back, louder as it comes
    return room(mix(.9 * swell(cut(low(skip(src('fire-whoosh'), .1), 1800), .6), .75), late(.42, .5 * thump(170, 70, .13)), late(.4, .3 * bell('vibraphone', A4, .9))), .1)


# ---------------------------------------------------------------- the Gatewarden: four tonnes of old machine, never a voice
BIG = dict(near=22)  # heard from across its yard


def iron(k=0, amount=1.0):
    """Struck iron plates, deep enough for its size."""
    return amount * mix(bend(skip(src('gate-metal'), .42), -5 - k), .5 * bend(src('car_trunk-slam'), -4 + k))


@sound('boss.step', 3, -23, spread=.05, most=2, gap=.08, **BIG)
def _(k): return room(mix(.3 * thump(95, 50, .16), .9 * low(high(cut(iron(k), .5), 120), 2600), .7 * high(src('land-concrete'), 140)), .12)


@sound('boss.slam', 2, -13, spread=.03, most=2, gap=.1, **BIG)
def _(k):
    return room(mix(.7 * thump(110, 36, .4), cut(iron(k), .9), 2 * high(src('break-rock'), 150), .5 * cut(high(src('impact-metal'), 90), 1.1)), .2)


@sound('boss.sweep', 2, -17, spread=.04, most=1, **BIG)
def _(k): return mix(bend(skip(src('whoosh_big-gust'), .42), -3 - k), .7 * bend(src('whoosh_fast-heavy'), -7), .25 * low(cut(iron(k), .6), 2500))


@sound('boss.stomp', 2, -14, spread=.03, most=1, **BIG)
def _(k): return room(mix(.7 * thump(100, 34, .4), late(.045, .5 * thump(120, 40, .3)), .9 * cut(iron(k), .7), 1.5 * high(src('break-rock'), 150)), .2)


@sound('boss.wave', 1, -24, spread=.02, most=3, **BIG)
def _(k): return mix(.6 * air(1.5, 300, 1100, 131), .35 * swell(bell('hand_bell', D5, 1.4), .3), .4 * thump(120, 60, .2))


@sound('boss.charge', 1, -16, most=1, **BIG)
def _(k): return mix(.7 * cut(low(bend(skip(src('hose-spray'), .3), -4), 7000), .9), .7 * cut(motor(1.3, 95, 150, 132), 1.3), .6 * cut(iron(1), .5))


@sound('boss.crash', 1, -12, most=1, **BIG)
def _(k):
    return room(mix(.7 * thump(105, 34, .45), iron(0), late(.09, .6 * iron(3)), 2 * high(src('break-rock'), 150), .6 * high(src('impact-metal'), 90), late(.25, .5 * bend(src('metal-drop'), -8))), .22)


@sound('boss.stone', 3, -21, spread=.07, most=3, gap=.06, **BIG)
def _(k): return room(mix(.5 * thump(140, 60, .16), 1.6 * cut(low(high(bend(src('break-rock'), -3 + 2 * k), 150), 1800), .45), .7 * low(high(bend(src('land-concrete'), -5), 120), 2200)), .12)


@sound('boss.burst', 1, -13, most=1, **BIG)
def _(k):  # its armour flies off and light rushes out
    return room(mix(.7 * thump(110, 36, .4), 2.2 * high(src('break-rock'), 150), late(.07, 1.4 * high(bend(src('break-rock'), 3), 200)), .6 * iron(2), .7 * low(skip(src('fire-whoosh'), .3), 4000), late(.15, .3 * bell('harp', D5, 1.6)), late(.27, .3 * bell('harp', A5, 1.6))), .25)


@sound('boss.wake', 1, -19, most=1, **BIG)
def _(k):  # furnace, gears, then the iron shifts
    return room(mix(.9 * swell(motor(1.7, 34, 88, 134), .8), late(.35, .5 * cut(iron(4), .7)), late(.95, .6 * cut(iron(1), .7)), .4 * swell(cut(low(src('fire-large'), 1500), 1.7), .7)), .18)


@sound('boss.calm', 1, -18, most=1, **BIG)
def _(k):  # the machine runs down and lets go: a warm chord is left
    notes = (A4 - 12, D5 - 12, FS6 - 24, A4, D5)
    return room(mix(.7 * cut(motor(2.0, 90, 26, 135), 2.0), .3 * cut(low(skip(src('hose-spray'), .3), 3000), 1.6), *[late(1.1 + .12 * i, .4 * bell('harp', n, 2.6)) for i, n in enumerate(notes)], late(1.5, .2 * bell('hand_bell', D5, 3.0))), .3)


@sound('boss.gate', 1, -19, most=1, **BIG)
def _(k):  # the gate stands: the call from the score on low bells
    return room(mix(*[late(.34 * i, .5 * bell('hand_bell', n - 12, 2.8)) for i, n in enumerate((A4, D5, E5))], *[late(.34 * i, .3 * bell('harp', n, 2.4)) for i, n in enumerate((A4, D5, E5))]), .35)


@sound('boss.rest', 1, -24, most=1, **BIG)
def _(k): return room(mix(.8 * cut(motor(1.5, 80, 28, 136), 1.5), late(.9, .4 * low(iron(4), 1500))), .15)


# Warnings last about a second, and each has a character of its own, so a player can learn to tell them apart by ear.
@sound('warn.slam', 1, -20, most=1, **BIG)
def _(k): return mix(.9 * swell(motor(1.0, 55, 140, 140)), .3 * swell(cut(low(src('chain-rattle'), 8000), 1.0)))


@sound('warn.sweep', 1, -21, most=1, **BIG)
def _(k): return mix(.8 * swell(cut(bend(skip(src('door-creak'), .25), -7), .9), .7), .5 * swell(motor(.9, 120, 75, 141), .6))


@sound('warn.toss', 1, -21, most=1, **BIG)
def _(k):  # a block is worked loose: stone knocks on stone, harder each time
    return mix(.4 * swell(motor(.9, 60, 80, 142), .5), *[late(.15 * i, (.35 + .12 * i) * low(bend(src('land-concrete'), -7 + i), 1800)) for i in range(4)], late(.56, 1.2 * cut(low(high(src('break-rock'), 200), 1800), .34)))


@sound('warn.charge', 1, -19, most=1, **BIG)
def _(k):  # three rising revs over building steam
    revs = mix(*[late(.3 * i, .7 * swell(motor(.34, 60 + 25 * i, 120 + 45 * i, 144 + i), .7)) for i in range(3)])
    return mix(revs, .5 * swell(cut(low(skip(src('hose-spray'), .3), 9000), 1.0)))


@sound('warn.stomp', 1, -20, most=1, **BIG)
def _(k): return mix(.7 * cut(iron(3), .35), late(.36, .9 * cut(iron(0), .35)), .5 * swell(motor(.95, 80, 50, 148), .8))


@sound('warn.waves', 1, -20, most=1, **BIG)
def _(k): return mix(.6 * cut(iron(3), .35), late(.36, .8 * cut(iron(0), .35)), .5 * swell(bell('hand_bell', D5, 1.0)), .4 * swell(bell('hand_bell', A5, 1.0)), .4 * swell(motor(.95, 60, 110, 149), .8))


# ---------------------------------------------------------------- menus: small, wooden and quiet
@sound('ui.move', 2, -35, spread=.03, most=2, gap=.03, group='interface')
def _(k): return low(bend(src('tick-wood'), -5 - 2 * k), 5000)


@sound('ui.select', 1, -29, most=2, gap=.03, group='interface')
def _(k): return mix(bend(src('tock-wood'), -3), .35 * bell('kalimba', D5, .35))


@sound('ui.back', 1, -30, most=2, gap=.03, group='interface')
def _(k): return mix(bend(src('tock-wood'), -8), .35 * bell('kalimba', A4, .3))


@sound('ui.open', 1, -28, most=1, group='interface')
def _(k): return mix(.8 * low(src('book-close'), 1500), .25 * low(cut(skip(src('page-turn'), .19), .35), 1800), .35 * bell('kalimba', A4, .5))


@sound('ui.close', 1, -28, most=1, group='interface')
def _(k): return mix(low(src('book-close'), 3000), .3 * cut(low(skip(src('page-turn'), .37), 5000), .2))


@sound('ui.deny', 1, -29, most=1, gap=.1, group='interface')
def _(k): return mix(low(bend(src('hit-wood'), -5), 1800), late(.09, .8 * low(bend(src('hit-wood'), -7), 1500)))


@sound('ui.equip', 2, -25, spread=.03, most=2, gap=.05, group='interface')
def _(k): return mix(.6 * low(skip(src('leather-grab'), .05), 1600), late(.05, .5 * low(bend(src('lock-latch'), -5), 2600)), late(.05, .7 * low(bend(src('hit-wood'), -3 + k), 2200)), late(.06, .25 * bell('kalimba', D5, .4)))


@sound('ui.upgrade', 1, -21, most=1, group='interface')
def _(k): return room(mix(tune((D5, FS5, A5, D6), .08, 'harp', 1.8, .4), late(.24, tune((D6, A6), .1, 'celesta', 1.6, .3)), .4 * thump(150, 60, .15)), .32)
