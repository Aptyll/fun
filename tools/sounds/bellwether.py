"""The Bellwether, the lost bell-sheep of Bellfrost: a heavy fleece, packed snow, and a bronze bell choked with ice.

It has no voice. What it is doing is told by its bell: dull and stopped for as long as it is lost, clear once the hero has knocked
the ice off. No other sound in the game is a stopped bell, so a warning is known by how the clapper knocks: rising for a butt,
hurried for a run, one swing up for a leap. A warning grows until its blow lands, so its length is that of the move's `BLOW` in
src/boss/bellwether/poses.ts (or `HOLE.creak`). src/boss/sounds.ts plays them.
"""
import numpy as np

from foes import glide, grow, quicken, slow, sound, swell
from kit import air, band, bell, bend, crackle, cut, high, late, low, mix, room, skip, src, thump
from recipes import A4, A5, BIG, D5, D6, E5, FS5


def clank(k=0, seconds=.16):
    """The clapper against bronze that cannot ring."""
    return mix(.8 * cut(bend(src('note-cowbell'), -7 + k), seconds), .5 * low(cut(bend(src('hit-metal'), -6 + k), seconds * .8), 2600), .2 * thump(260, 170, .04))


def fleece(k=0, seconds=.5): return cut(low(bend(skip(src('cloth-flag'), .05 + .09 * (k % 4)), -5 + k), 3200), seconds)
def snow(k=0, pitch=-6, seconds=.3): return cut(bend(skip(src(['step-snow', 'step-powder'][k % 2]), 0), pitch), seconds)
def hoof(k=0): return mix(.45 * thump(130, 62, .11), .8 * low(snow(k, -7, .22), 4200), .3 * cut(bend(src('tock-wood'), -7 + k), .08))
def fall(k=0): return mix(.42 * thump(115, 42, .34), .9 * snow(k, -10, .5), .6 * low(cut(src('whoosh_big-thump'), .9), 1500))  # a great soft weight comes down


def ring(note, seconds, power=1.0):
    """The bell as it was made to sound."""
    return power * mix(.7 * bell('church_bell', note, seconds), .5 * bell('hand_bell', note + 12, seconds * .8), .25 * bell('tubular_bell', note, seconds))


# ---------------------------------------------------------------- warnings
@sound('warn.bellwether.butt', 1, -20, most=1, **BIG)
def _(k):  # the head goes down, knock by knock, each higher than the last
    return mix(quicken(.98, 6, lambda i, f: clank(-4 + 11 * f), .8), .5 * grow(fleece(0, 1.0), 1.0), .35 * grow(air(1.0, 300, 1300, 501), 1.0))


@sound('warn.bellwether.pounce', 1, -20, most=1, **BIG)
def _(k):  # it gathers itself in the snow, then the bell swings up with it and hangs
    return mix(late(.05, .8 * snow(0, -8, .4)), late(.28, .6 * snow(1, -5, .3)), late(.52, .9 * clank(3, .3)), late(.5, .7 * grow(air(.62, 500, 2600, 502), .62)), late(.8, .7 * clank(8, .2)))


@sound('warn.bellwether.kick', 1, -20, most=1, **BIG)
def _(k):  # three quick knocks close together
    return mix(*[late(.2 * i, (.6 + .2 * i) * clank(7 - 2 * i, .14)) for i in range(3)], .6 * grow(fleece(2, .72), .72), .3 * grow(air(.72, 1400, 500, 503), .72))


@sound('warn.bellwether.run', 1, -19, most=1, **BIG)
def _(k):  # a hoof paws the ice, twice, and the bell begins to shake
    paw = high(skip(src('ice_skate-glide'), .1), 300)
    return mix(late(.22, .9 * cut(bend(paw, -3), .32)), late(.62, cut(bend(paw, 0), .36)), quicken(1.02, 13, lambda i, f: .8 * clank(-2 + 5 * f, .09), .62), .4 * grow(low(src('rumble-quake'), 420), 1.05))


@sound('warn.bellwether.flock', 1, -20, most=1, **BIG)
def _(k):  # its whole fleece shakes, and lumps of snow drop and begin to tremble
    return mix(late(.1, quicken(.5, 7, lambda i, f: fleece(i, .16), .9)), *[late(.55 + .07 * i, .6 * snow(i, -8 + i % 3, .2)) for i in range(6)], late(.75, .8 * grow(low(high(src('rumble-quake'), 70), 900), .74)), late(.75, .35 * grow(crackle(.74, 60, 700, 3000, 504)[::-1], .74)))


@sound('warn.bellwether.storm', 1, -20, most=1, **BIG)
def _(k):  # wind out of nowhere, and the bell swings once each way in it
    return mix(grow(band(src('wind-gale'), 250, 4500), 1.05), .5 * grow(air(1.05, 350, 2200, 505), 1.05), late(.15, .7 * clank(-5, .4)), late(.62, .8 * clank(0, .4)))


@sound('warn.bellwether.crack', 3, -23, spread=.03, most=3, gap=.05, **BIG)
def _(k):  # lake ice about to give: ticks that run together over a sinking groan
    return mix(quicken(1.12, 16, lambda i, f: .8 * cut(bend(skip(src('ice-crack'), [.05, .3, .0][(i + k) % 3]), 6 - 3 * f), .05), .55), .5 * grow(glide(low(bend(src('floor-creak'), -8), 1400), 1.14, 0, -4), 1.14))


# ---------------------------------------------------------------- blows
@sound('boss.bellwether.butt', 2, -14, spread=.03, most=1, **BIG)
def _(k): return room(mix(fall(k), .7 * clank(-5, .3), .6 * low(bend(src('punch-body'), -4), 1800)), .14)


@sound('boss.bellwether.leap', 1, -19, most=1, **BIG)
def _(k): return mix(.8 * snow(1, -8, .4), .6 * bend(src('whoosh_big-cape'), -3), .5 * clank(4, .2))


@sound('boss.bellwether.land', 1, -12, most=1, **BIG)
def _(k): return room(mix(fall(0), late(.03, .8 * cut(bend(src('ice-crack'), -9), .5)), late(.06, .6 * clank(-7, .35)), .4 * cut(low(src('rumble-quake'), 500), .9)), .2)


@sound('boss.bellwether.kick', 2, -16, spread=.04, most=1, **BIG)
def _(k): return mix(.9 * bend(skip(src('whoosh_fast-heavy'), .045), -3 - k), .6 * snow(k, -4, .3), .5 * clank(2, .15), .3 * thump(160, 70, .12))


@sound('boss.bellwether.run', 1, -17, most=1, **BIG)
def _(k):  # off it goes: a gallop of soft hooves with the bell knocking along
    return mix(*[late(t, (1 - .12 * i) * mix(hoof(i), .5 * clank(-3 + 2 * (i % 2), .1))) for i, t in enumerate((0, .1, .26, .36, .54, .64, .82))], .5 * swell(cut(low(src('pro_whoosh_big-long'), 2400), 1.1), .3))


@sound('boss.bellwether.stuck', 1, -13, most=1, **BIG)
def _(k):  # through the ice and into the water, and the bell goes down on the lake
    return room(mix(.35 * thump(130, 45, .3), .9 * cut(high(src('break-rock'), 250), .5), .9 * high(src('splash-big'), 120), late(.16, clank(-6, .5)), late(.5, slow(.7, 6, lambda i, f: .4 * bend(src('ice-cubes'), -3 + 2 * i)))), .18)


@sound('boss.bellwether.skid', 1, -19, most=1, **BIG)
def _(k): return mix(glide(high(skip(src('ice_skate-glide'), .1), 250), .5, -2, -8), .7 * snow(0, -6, .5), *[late(.12 * i, (.6 - .15 * i) * clank(-4, .15)) for i in range(3)])


@sound('boss.bellwether.shake', 1, -19, most=1, gap=.3, **BIG)
def _(k): return mix(*[late(.06 * i, .8 * fleece(i, .2)) for i in range(5)], *[late(.05 + .05 * i, .5 * snow(i, -7, .2)) for i in range(5)], .4 * clank(-3, .2))


@sound('boss.bellwether.roll', 2, -18, spread=.03, most=2, **BIG)
def _(k):  # many snowballs under way: round, soft and wide
    n = 1.5
    return mix(.9 * swell(cut(low(high(src('rumble-quake'), 80), 1100), n), .4), *[late(.09 * i, (.7 - .035 * i) * low(snow(i + k, -9 + i % 4, .18), 3000)) for i in range(15)])


@sound('boss.bellwether.puff', 4, -22, spread=.06, most=3, gap=.04, **BIG)
def _(k): return mix(.9 * snow(k, -4 + 2 * k, .3), .5 * low(cut(bend(src('blow-puff'), -3 + k), .3), 3500), .25 * thump(170, 90, .06))


@sound('boss.bellwether.stamp', 1, -13, most=1, **BIG)
def _(k): return room(mix(fall(1), .8 * cut(bend(src('ice-crack'), -11), .6), .6 * swell(cut(band(src('wind-gale'), 200, 3500), 1.6), .2), .5 * clank(-7, .4)), .22)


@sound('boss.bellwether.crack', 2, -17, spread=.04, most=2, gap=.05, **BIG)
def _(k): return room(mix(.9 * cut(bend(src('ice-crack'), -3 - 2 * k), .4), .7 * high(cut(src('splash-small'), .6), 200), .3 * thump(160, 70, .14), late(.12, .4 * bend(src('ice-cubes'), k))), .12)


@sound('boss.bellwether.chip', 2, -15, spread=0, most=2, **BIG)
def _(k):  # ice off the bell. Under it, for the first time, a little of its true note
    return mix(.8 * cut(high(src('break-glass'), 900), .3), .7 * cut(bend(src('ice-cubes'), 2), .3), .8 * clank(3 + 2 * k, .2), ring((D5, E5)[k], .7, .5))


@sound('boss.bellwether.ring', 1, -14, most=1, **BIG)
def _(k):  # it rings, clear over the lake
    return room(mix(.6 * cut(high(src('break-glass'), 700), .5), ring(D5, 3.6), late(.02, .35 * bell('hand_bell', A5, 2.4)), late(.62, ring(D5, 2.8, .45))), .32)


@sound('boss.bellwether.chime', 1, -25, spread=.01, most=1, **BIG)
def _(k): return room(mix(ring(D5, 2.6), late(.8, ring(A4, 2.4, .5))), .3)  # at rest, now and then


@sound('boss.step.bellwether', 4, -23, spread=.05, most=2, gap=.07, **BIG)
def _(k): return mix(hoof(k), late(.03, .22 * clank(-6 + k, .1)))


# ---------------------------------------------------------------- moods
@sound('boss.bellwether.wake', 1, -18, most=1, **BIG)
def _(k):  # snow slides off, a deep breath of wool, and the bell knocks, stopped
    return room(mix(*[late(.12 * i, .7 * snow(i, -9 + i, .4)) for i in range(4)], late(.5, .8 * fleece(1, .7)), late(1.35, fall(0)), late(1.5, .9 * clank(-5, .4)), late(1.95, .8 * clank(-3, .4))), .2)


@sound('boss.bellwether.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(cut(high(src('break-glass'), 450), .9), .9 * cut(bend(src('ice-crack'), -7), .6), *[late(.15 + .11 * i, (.7 - .1 * i) * bend(src('ice-cubes'), -5 + 2 * i)) for i in range(5)], .4 * thump(120, 45, .3)), .24)


@sound('boss.bellwether.calm', 1, -17, most=1, **BIG)
def _(k):  # the last ice falls and rustles away; the bell itself follows by `chime` and `ring`
    return room(mix(.6 * cut(high(src('break-glass'), 450), .8), slow(.9, 8, lambda i, f: .6 * bend(src('ice-cubes'), 3 - 8 * f)), *[late(1.1 + .34 * i, ring(n, 3.4 - .3 * i, .6)) for i, n in enumerate((D5 - 12, A4, D5, FS5))], late(1.6, .4 * fleece(0, .9))), .32)


@sound('boss.bellwether.rest', 1, -23, most=1, **BIG)
def _(k): return room(mix(.7 * fleece(0, .8), late(.5, .8 * snow(0, -8, .5)), late(.8, .6 * clank(-6, .4))), .18)
