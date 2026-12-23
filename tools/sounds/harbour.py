"""The Harbourmaster, boss of Golden Reach: chain, ratchet and rope, on the creaking timbers of a harbour.

No motor (the Gatewarden's), no copper or horn (the Snuffer's), no clockwork (the Galewing's). What it does is heard in what the chain does: it runs out, it goes tight, it winds in.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/harbour/poses.ts. src/boss/sounds.ts plays them.
"""
import numpy as np

from foes import glide, quicken, shiver, slow, swell
from kit import SR, air, bend, crackle, cut, high, late, low, mix, room, skip, src, thump
from recipes import BIG, sound


def link(k=0, seconds=.09):
    """One heavy link falling on another."""
    return cut(mix(bend(src('tick-metal'), -7 + k), .5 * bend(src('hit-metal'), -4 + k), .4 * bend(src('knock-wood'), -5 + k)), seconds)


def pawl(k=0): return mix(cut(bend(src('ratchet-wrench'), -6 + k), .07), .6 * cut(bend(src('tock-wood'), -6 + k), .08))  # the winch's catch dropping into the next tooth
def timber(k=0, seconds=.8): return cut(even(bend(skip(src('swing-creak'), .1), -8 + k)), seconds)  # a hull taking the strain
def beam(k=0, seconds=.5): return cut(mix(bend(src('land-wood'), -6 + k), .6 * bend(src('hit-wood'), -8 + k)), seconds)
def rope(k=0): return cut(bend(src('whoosh-rope'), k), .7)
def chain(seconds, k=0): return cut(even(bend(np.tile(src('chain-rattle'), 4), -5 + k)), seconds)


def cut_at(seconds, x):
    """Stops within a few hundredths of a second, so a warning that is still growing ends as the blow lands."""
    y = x[:int(seconds * SR)].copy()
    y[-1440:] *= np.linspace(1, 0, 1440)
    return y


def even(x):
    """Levels a recording, so that a swell can shape it."""
    y = x / (np.sqrt(np.convolve(x ** 2, np.ones(4800) / 4800, 'same')) + 1e-2)
    return y / np.abs(y).max()


# ---------------------------------------------------------------- warnings
@sound('warn.harbour.cast', 1, -20, most=1, **BIG)
def _(k):  # chain is pulled off the drum, tooth by tooth, and the boom leans back
    return mix(quicken(1.15, 11, lambda i, f: pawl(-2 + 9 * f), .7), .7 * swell(timber(0, 1.2), .95), .3 * swell(chain(1.2), .95))


@sound('warn.harbour.haul', 1, -19, most=1, **BIG)
def _(k):  # the chain goes tight and sings
    n = int(.95 * SR)
    f = 170 * 2 ** (1.1 * np.linspace(0, 1, n) ** 1.5)
    turn = np.cumsum(f) / SR
    taut = sum(np.sin(2 * np.pi * h * turn) / h for h in (1, 2.76, 5.4))
    return mix(.5 * swell(shiver(taut / np.abs(taut).max(), 9, 34, .5), .97), .9 * swell(glide(even(skip(src('door-creak'), .1)), .95, -8, 1), .97), .5 * quicken(.9, 14, lambda i, f_: link(8 * f_, .06), .75))


@sound('warn.harbour.whirl', 1, -20, most=1, **BIG)
def _(k):  # round and round overhead, each pass sooner than the last
    return cut_at(1.35, mix(quicken(1.2, 5, lambda i, f: rope(-9 + 6 * f), .7), .35 * swell(chain(1.35, 2), .95)))


@sound('warn.harbour.reel', 1, -20, most=1, **BIG)
def _(k):  # wound in short: the passes turn small and high
    return mix(quicken(1.2, 9, lambda i, f: .8 * cut(rope(-1 + 8 * f), .3), .8), .8 * quicken(1.3, 18, lambda i, f: pawl(3 + 5 * f), .85))


@sound('warn.harbour.pinch', 1, -20, most=1, **BIG)
def _(k):  # the pincer creaks open: four dry clacks and a stretch of leather
    return mix(*[late(.2 * i, (.6 + .12 * i) * cut(bend(src('note-wood_block'), -9 + 2 * i), .16)) for i in range(4)], .8 * swell(cut(even(glide(src('leather-grab'), .92, -7, -2)), .92), .95), .3 * swell(timber(5, .92), .95))


@sound('warn.harbour.stamp', 1, -20, most=1, **BIG)
def _(k):  # its six legs lift one by one, up a wooden stair
    return mix(*[late(.15 * i, (.55 + .08 * i) * beam(-2 + 2.5 * i, .22)) for i in range(6)], .6 * swell(timber(-4, 1.05), .95))


@sound('warn.harbour.gale', 1, -18, most=1, **BIG)
def _(k):  # canvas fills, ropes strain, the wind climbs for three long seconds
    n = 3.0
    wind = mix(swell(cut(even(glide(np.tile(skip(src('wind-gale'), .5), 2), n, -5, 6)), n), .97), .7 * swell(air(n, 260, 1700, 601), .97))
    return mix(wind, .5 * quicken(2.9, 20, lambda i, f: cut(bend(src('cloth-flag'), -5 + 6 * f), .22), .65), *[late(t, .45 * timber(p, .7)) for t, p in ((.3, -3), (1.2, 0), (2.1, 3))])


@sound('warn.harbour.devils', 1, -21, most=1, **BIG)
def _(k):  # sand lifted off the ground, spinning up
    return mix(swell(shiver(air(1.0, 700, 3600, 602), 4, 15, .8), .96), .8 * swell(crackle(1.0, 150, 1800, 6000, 603)[::-1][:SR], .96))


# ---------------------------------------------------------------- blows
@sound('boss.harbour.cast', 2, -14, spread=.03, most=1, **BIG)
def _(k):  # the anchor bites, and the rest of the chain drops after it
    return room(mix(.6 * thump(125, 42, .28), .8 * cut(bend(src('impact-metal'), -6 + k), .8), .8 * high(bend(src('break-rock'), -3), 160), late(.06, .5 * slow(.55, 9, lambda i, f: link(-2 * f + k)))), .18)


@sound('boss.harbour.haul', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.7 * thump(105, 36, .4), beam(-3 + k, .6), .7 * cut(bend(src('metal-drop'), -8), .7), .6 * cut(high(src('waves-sand'), 300), .7), .7 * chain(.4)), .2)


@sound('boss.harbour.snag', 1, -13, most=1, **BIG)
def _(k):  # the chain slaps round the post, bites, and the hull groans at the end of it
    return room(mix(*[late(.05 * i, (1 - .1 * i) * link(-3 + 2 * i, .16)) for i in range(5)], late(.02, beam(2, .4)), .5 * thump(150, 60, .2), late(.28, .9 * cut(timber(-2, 1.3), 1.3)), late(.3, .4 * cut(src('bed-creak'), .9))), .22)


@sound('boss.harbour.uproot', 1, -15, most=1, **BIG)
def _(k): return room(mix(cut(bend(src('break-crate'), -5), .9), .5 * thump(110, 45, .3), late(.1, .7 * timber(3, .5)), late(.35, .8 * beam(-1, .4)), late(.4, .5 * chain(.6))), .18)


@sound('boss.harbour.whirl', 2, -16, spread=.04, most=1, **BIG)
def _(k): return mix(1.1 * bend(skip(src('whoosh_big-gust'), .42), -2 - k), .7 * swell(chain(.6, 3), .3), late(.05, .7 * cut(high(src('waves-sand'), 400), .6)), .35 * thump(120, 55, .2))


@sound('boss.harbour.reel', 2, -16, spread=.04, most=1, **BIG)
def _(k): return mix(cut(bend(src('whoosh-spin'), -2 - k), .5), .8 * cut(chain(.4, 6), .4), .5 * thump(170, 80, .16), .7 * link(2 + k, .2))


@sound('boss.harbour.pinch', 2, -15, spread=.04, most=1, **BIG)
def _(k): return room(mix(1.0 * cut(bend(src('note-wood_block'), -14 + k), .3), beam(3 + k, .3), .5 * cut(bend(src('hit-metal'), -2), .3), .35 * thump(170, 80, .12)), .14)


@sound('boss.harbour.stamp', 2, -14, spread=.03, most=1, **BIG)
def _(k): return room(mix(.7 * thump(110, 38, .34), *[late(.018 * i, .8 * beam(-3 + (i * 5) % 4 + k, .3)) for i in range(4)], .7 * cut(high(src('waves-sand'), 300), .6)), .18)


@sound('boss.harbour.gale', 1, -12, most=1, **BIG)
def _(k):  # everything the harbour was holding back
    return room(mix(1.2 * bend(skip(src('whoosh_big-gust'), .42), -5), late(.1, .9 * swell(cut(even(np.tile(skip(src('wind-gale'), 1.0), 2)), 1.6), .2)), .5 * thump(105, 40, .4), late(.05, .6 * cut(bend(src('cloth-flag'), -4), .8)), late(.25, .4 * timber(-5, .9))), .16)


@sound('boss.harbour.devils', 1, -18, most=1, **BIG)
def _(k): return mix(*[late(.08 * i, .7 * swell(air(.8, 900 + 300 * i, 2400 + 300 * i, 610 + i), .3)) for i in range(4)], .6 * cut(high(src('waves-sand'), 500), .9), .3 * thump(150, 70, .15))


@sound('boss.harbour.scuttle', 2, -21, spread=.05, most=1, **BIG)
def _(k): return mix(*[late(.075 * i, (.7 + .3 * (i % 2)) * beam(4 + (i * 7) % 5 + k, .13)) for i in range(8)], .3 * chain(.6, 4))


@sound('boss.step.harbour', 4, -26, spread=.06, most=3, gap=.06, **BIG)
def _(k): return mix(.7 * low(beam((0, 3, 1, 4)[k], .2), 2600), .5 * cut(high(src('step-wood'), 200), .15), .18 * link(k, .06), .2 * thump(130, 75, .08))


@sound('boss.harbour.land', 1, -15, most=1, **BIG)
def _(k): return room(mix(.7 * thump(110, 40, .35), beam(-4, .6), late(.09, .6 * beam(-1, .4)), late(.15, .6 * chain(.7)), .6 * cut(high(src('waves-sand'), 300), .8)), .2)


# ---------------------------------------------------------------- moods
@sound('boss.harbour.wake', 1, -18, most=1, **BIG)
def _(k):  # sand runs off old timbers, the winch takes up the slack, it stands
    return room(mix(.6 * cut(high(src('waves-sand'), 400), 1.4), .9 * timber(-4, 1.2), late(.55, .8 * quicken(.8, 9, lambda i, f: pawl(-4 + 5 * f))), late(.6, .4 * chain(.9))), .16)


@sound('boss.harbour.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.6 * thump(115, 40, .35), .8 * cut(bend(src('break-crate'), -3), .8), .8 * bend(skip(src('whoosh_big-gust'), .42), -3), late(.12, .8 * slow(.7, 12, lambda i, f: pawl(6 - 8 * f)))), .22)


@sound('boss.harbour.calm', 1, -18, most=1, **BIG)
def _(k):  # the winch lets go, tooth by tooth, until nothing pulls any more
    return room(mix(slow(1.9, 20, lambda i, f: pawl(3 - 8 * f)), .4 * swell(chain(1.6, -2), .2), late(.7, .7 * cut(glide(timber(0, 1.4), 1.2, 0, -5), 1.2)), .4 * swell(air(2.4, 1300, 320, 620), .3)), .26)


@sound('boss.harbour.set', 1, -17, most=1, **BIG)
def _(k):  # the anchor is laid down, gently
    return room(mix(.5 * thump(110, 55, .22), .5 * cut(bend(src('metal-drop'), -10), .6), .6 * cut(high(src('waves-sand'), 300), .7), late(.12, .7 * slow(.8, 8, lambda i, f: link(-3 * f)))), .22)


@sound('boss.harbour.rest', 1, -22, most=1, **BIG)
def _(k): return room(mix(.9 * timber(-6, 1.2), late(.6, .5 * slow(.7, 7, lambda i, f: pawl(-2 - 4 * f))), late(1.1, .7 * beam(-5, .4))), .16)
