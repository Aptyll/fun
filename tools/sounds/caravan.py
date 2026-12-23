"""The lamp caravan of a world event: harness bells, a wooden wagon and slow hooves, so it is heard before it is seen.

Everything on it is wood, rope and small brass. Its bells ring in D like the lamps of the road, a hopeful open fifth, and the same notes come back when its lamps are lit
again and when it arrives. Nothing here warns of a blow. src/events/caravan/caravan.ts plays them.
"""
import numpy as np

from foes import B4, D4, E4, FS4, sound
from kit import air, bell, bend, cut, fade, late, low, mix, room, skip, src, thump
from recipes import A4, A5, D5, D6, FS5


def jingle(seconds, n, seed, notes=(D6, A5, FS5 + 12, A5)):
    """Small bells on a collar, shaken by a slow walk."""
    r = np.random.default_rng(seed)
    return mix(*[late(seconds * (i + .35 * r.random()) / n, r.uniform(.45, 1) * bell('hand_bell', notes[i % len(notes)], .7)) for i in range(n)])


def knock(k, down): return bend(src('hit-wood'), down + k)


@sound('event.caravan.come', 1, -20, most=1, near=16)
def _(k):  # far off, then nearer
    return room(mix(.35 * jingle(1.0, 5, 3), late(1.0, .7 * jingle(1.0, 5, 4)), late(.15, .5 * bell('hand_bell', D5, 2.4)), late(1.1, .6 * bell('hand_bell', A4, 2.8))), .34)


@sound('event.caravan.hoof', 4, -33, spread=.05, most=3)
def _(k): return mix(.8 * low(cut(bend(src('step-stone'), -5 + k % 3), .22), 1600), .5 * thump(150 + 8 * k, 80, .06), .22 * low(cut(bend(src('knock-wood'), -4 - k), .12), 1800))


@sound('event.caravan.roll', 4, -34, spread=.04, most=2)
def _(k):  # a wheel over a joint in the paving, an axle that wants oil, and now and then a bell
    return mix(.6 * low(cut(bend(src('door-creak'), -7 + 2 * k), .5), 1400), late(.10, .5 * low(cut(knock(k, -12), .25), 900)), late(.16, .30 * jingle(.5, 2 + k % 2, 20 + k)))


@sound('event.caravan.hit', 3, -22, spread=.04, most=2, gap=.08)
def _(k): return mix(.8 * low(cut(knock(k, -7), .35), 2200), .5 * thump(150, 60, .10), late(.05, .35 * jingle(.3, 3, 30 + k)))


@sound('event.caravan.stop', 1, -17, most=1)
def _(k):  # it goes down on one side, and its lamps with it
    return room(mix(low(cut(bend(src('door-creak'), -9), .7), 1200), late(.34, thump(120, 40, .3)), late(.36, .9 * low(knock(0, -11), 1600)), late(.52, .5 * low(knock(0, -8), 1600)), late(.40, .5 * jingle(.5, 5, 41)),
                    *[late(.5 + .17 * i, .5 * bell('kalimba', n, .9)) for i, n in enumerate((A4, FS4, E4, D4))]), .2)


@sound('event.caravan.lamp', 1, -23, most=4, gap=.05)
def _(k): return room(mix(.5 * low(cut(bend(skip(src('fire-whoosh'), .2), 2), .5), 1800), .5 * bell('kalimba', D5, 1.1), .3 * bell('hand_bell', D5, 1.3)), .22)  # D; the game raises it up the chord


@sound('event.caravan.rise', 1, -18, most=1)
def _(k):  # back on its wheels
    return room(mix(.8 * low(cut(bend(src('door-creak'), -5), .5), 1400), late(.42, .8 * low(knock(0, -9), 1500)), late(.42, .7 * thump(120, 55, .16)), late(.5, .5 * jingle(.7, 6, 50)), *[late(.5 + .09 * i, .5 * bell('harp', n, 1.6)) for i, n in enumerate((D5, FS5, A5, D6))]), .26)


@sound('event.caravan.market', 1, -20, most=1)
def _(k):  # canvas unrolled, a table set, and a tune to say come here
    canvas = low(air(.8, 300, 700, 61), 1100)
    return room(mix(.5 * canvas, late(.62, .5 * low(knock(0, -6), 1800)), *[late(.75 + .17 * i, .55 * bell('nylon_guitar', n, 1.4)) for i, n in enumerate((D4, A4, FS4, A4, B4, A4))], late(1.8, .4 * bell('hand_bell', D5, 2.0)), .4 * late(1.9, jingle(.6, 4, 62))), .22)
