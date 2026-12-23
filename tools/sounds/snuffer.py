"""The Great Snuffer, the last boss: a walking lamp of copper and brass, with wooden shutters, a flame inside and a horn that breathes light in.

The Gatewarden is iron, gears and a growling motor. This one never growls: copper rings, wood claps, gas hisses, air moves.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/snuffer/poses.ts. src/boss/snuffer/sounds.ts plays them.
"""
import numpy as np

from foes import glide, grow, held, quicken, shiver, swell
from kit import SR, air, bell, bend, crackle, cut, high, late, low, mix, room, skip, src, thump
from recipes import A4, A5, BIG, D5, D6, FS5, sound


def copper(k=0, seconds=1.2):
    """A struck copper hood: big, hollow, ringing."""
    return cut(mix(bend(src('pot-clang'), -9 + k), .6 * bend(src('bin-lid'), -5 + k), .5 * bend(src('note-handpan'), k)), seconds)


def shutter(k=0): return mix(cut(bend(src('cupboard-shut'), 1 + k), .3), .5 * cut(bend(src('tock-wood'), -4 + k), .12))
def lid(k=0): return mix(.8 * cut(bend(src('pot_lid-set'), -3 + k), .5), .3 * cut(bend(src('bin-lid'), 2 + k), .3))
def gas(seconds, seed): return mix(cut(low(high(skip(src('hose-spray'), .3), 500), 7000), seconds), .5 * air(seconds, 1200, 3200, seed))


def horn(seconds, note, start, end):
    """The horn as air goes through it: a round, reedy tone. `start` and `end` bend it, in semitones."""
    n = int((seconds + .3) * SR)
    turn = np.cumsum(np.full(n * 2, 440 * 2 ** ((note - 69) / 12))) / SR
    pipe = sum(np.sin(2 * np.pi * h * turn) / h ** 1.5 for h in (1, 2, 3, 4, 5, 6))
    return mix(.8 * glide(pipe / np.abs(pipe).max(), seconds, start, end), .5 * air(seconds, 260 * 2 ** (start / 12), 260 * 2 ** (end / 12 + .6), int(note)))


def even(x):
    """Levels a recording, so that a swell can shape it."""
    y = x / (np.sqrt(np.convolve(x ** 2, np.ones(4800) / 4800, 'same')) + 1e-3)
    return y / np.abs(y).max()


# ---------------------------------------------------------------- warnings
@sound('warn.snuffer.snuff', 1, -20, most=1, **BIG)
def _(k):  # the hood goes up on its chain, link by link, ringing higher
    return mix(quicken(1.1, 9, lambda i, f: cut(bend(src('pot_lid-set'), -8 + 12 * f), .16), .75), .5 * grow(cut(src('chain-rattle'), 1.1), 1.1), .35 * grow(horn(1.1, 62, 0, 7), 1.1))


@sound('warn.snuffer.sweep', 1, -20, most=1, **BIG)
def _(k):  # the rim is dragged back over the floor: a scrape that sinks, then hangs
    scrape = glide(high(skip(src('garage_door-open'), 2.0), 250), 1.0, 7, -3)
    return mix(grow(even(scrape), 1.0), .4 * grow(horn(1.0, 66, 5, -7), 1.0), .3 * grow(air(1.0, 1800, 500, 402), 1.0))


@sound('warn.snuffer.glare', 1, -20, most=1, gap=.3, **BIG)
def _(k):  # four shutters clap open one after another while the light behind them swells
    return mix(*[late(.27 * i, (.6 + .13 * i) * shutter(3 * i)) for i in range(4)], .5 * grow(gas(1.13, 403), 1.13), .35 * grow(shiver(held('vibraphone', A5, 1.13), 6, 18, .6), 1.13))


@sound('warn.snuffer.sparks', 1, -22, most=1, **BIG)
def _(k):  # sparks gather in the roof
    return mix(crackle(1.0, 110, 2200, 7000, 404)[::-1][:int(1.0 * SR)], quicken(.9, 7, lambda i, f: .5 * bell('celesta', int(D6 + [0, 2, 4, 7, 9, 12, 14][i]), .2), .8))


@sound('warn.snuffer.spark', 3, -24, spread=.03, most=3, gap=.08, **BIG)
def _(k):  # one spark coming down: a small falling whistle with a fizz
    n = int(.94 * SR)
    turn = np.cumsum(2300 * 2 ** (-1.1 * np.linspace(0, 1, n) ** 1.6 + .08 * k)) / SR
    return mix(.4 * swell(np.sin(2 * np.pi * turn) + .15 * np.sin(4 * np.pi * turn), .97), .5 * grow(high(cut(skip(src('fire-small'), .5 + .9 * k), .94), 1500), .94))


@sound('warn.snuffer.draw', 1, -19, most=1, **BIG)
def _(k):  # the horn breathes in, long and rising, and the shutters rattle
    return mix(grow(horn(2.42, 57, 0, 12), 2.42), .6 * grow(air(2.4, 400, 2600, 406), 2.42), .35 * quicken(2.35, 22, lambda i, f: shutter(5 * f - 2), .6))


@sound('warn.snuffer.hush', 1, -20, most=1, **BIG)
def _(k):  # three falling notes, one for each lamp, and everything holds its breath
    return mix(*[late(.42 * i, bell('vibraphone', n, 1.5 - .42 * i)) for i, n in enumerate((D6, A5, FS5))], .5 * grow(air(1.48, 2600, 700, 407), 1.48), .3 * grow(horn(1.48, 62, 5, -2), 1.48))


# ---------------------------------------------------------------- blows
@sound('boss.snuffer.snuff', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.35 * thump(120, 45, .35), high(copper(k), 90), .8 * high(src('break-rock'), 200), late(.09, .35 * copper(k + 5, .7))), .22)


@sound('boss.snuffer.sweep', 2, -17, spread=.04, most=1, **BIG)
def _(k): return mix(bend(skip(src('whoosh_big-gust'), .42), -1 - k), .5 * bend(src('whoosh_fast-heavy'), -4), .3 * swell(copper(4 + k, .7), .3))


@sound('boss.snuffer.glare', 2, -16, spread=.02, most=1, gap=.2, **BIG)
def _(k): return room(mix(.9 * low(skip(src('fire-whoosh'), .3), 6000), .5 * shutter(-3), .5 * bell('vibraphone', D6, .9), .35 * bell('vibraphone', A5, .9), .3 * thump(170, 80, .15)), .18)


@sound('boss.snuffer.spark', 3, -21, spread=.06, most=3, gap=.05, **BIG)
def _(k): return mix(.4 * thump(220, 110, .08), .7 * cut(bend(src('match-strike'), 2 * k), .4), .5 * crackle(.4, 26, 1800, 6500, 410 + k))


@sound('boss.snuffer.draw', 1, -14, most=1, **BIG)
def _(k):  # it lets go of everything it breathed in
    return room(mix(.35 * thump(120, 45, .4), .9 * cut(low(src('fire-whoosh'), 5000), 1.3), .7 * cut(horn(1.1, 57, 0, -9), 1.0), .5 * copper(-2)), .25)


@sound('boss.snuffer.hush', 1, -17, most=1, **BIG)
def _(k):  # its shutters lock, clap, clap, clap
    return room(mix(*[late(.09 * i, shutter(-2 - 2 * i)) for i in range(3)], late(.3, .7 * lid(-5)), .4 * air(.6, 900, 250, 412)), .3)


@sound('boss.snuffer.dazzle', 1, -15, most=1, **BIG)
def _(k):  # too much light to hold: everything flies open on a bright chord
    return room(mix(*[late(.06 * i, .8 * shutter(2 + 2 * i)) for i in range(4)], .7 * low(skip(src('fire-whoosh'), .3), 7000), *[late(.1 + .06 * i, .45 * bell('vibraphone', n, 2.2)) for i, n in enumerate((D5, FS5, A5, D6))]), .28)


@sound('boss.snuffer.wave', 1, -23, spread=.02, most=3, **BIG)
def _(k): return mix(.6 * air(1.4, 500, 1500, 413), .4 * swell(copper(-3, 1.3), .3), .3 * thump(130, 70, .2))


@sound('boss.step.snuffer', 3, -23, spread=.05, most=2, gap=.08, **BIG)
def _(k): return room(mix(.3 * thump(120, 65, .13), .9 * low(cut(copper(k - 3), .35), 2600), .5 * cut(bend(src('floor-creak'), 2 * k), .25)), .12)


@sound('boss.snuffer.land', 1, -14, most=1, **BIG)
def _(k): return room(mix(.35 * thump(115, 45, .35), high(copper(-3), 90), late(.12, .6 * shutter(-3)), late(.2, .5 * shutter(0))), .22)


# ---------------------------------------------------------------- moods and lamps
@sound('boss.snuffer.wake', 1, -18, most=1, **BIG)
def _(k):  # a flame catches, the shutters blink, it stands up
    return room(mix(.8 * cut(src('gas_stove-ignite'), 1.4), *[late(t, .7 * shutter(p)) for t, p in ((.5, 0), (.66, 3), (1.0, -2))], late(.7, .5 * swell(horn(1.0, 57, -5, 0), .7)), late(1.2, .4 * copper(-4))), .2)


@sound('boss.snuffer.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.8 * low(skip(src('fire-whoosh'), .3), 6000), copper(2), *[late(.12 + .1 * i, .7 * shutter(i)) for i in range(5)], .4 * thump(120, 45, .3)), .24)


@sound('boss.snuffer.calm', 1, -18, most=1, **BIG)
def _(k):  # a long breath out, and it opens for good
    return room(mix(.7 * swell(horn(2.0, 62, 0, -5), .25), .5 * air(2.0, 1100, 350, 415), *[late(1.0 + .3 * i, .4 * shutter(-2 * i)) for i in range(3)], *[late(1.3 + .14 * i, .45 * bell('vibraphone', n, 2.8)) for i, n in enumerate((D5 - 12, A4, D5, FS5))]), .3)


@sound('boss.snuffer.set', 1, -19, most=1, **BIG)
def _(k): return room(mix(.8 * copper(-5, 1.5), .3 * thump(110, 60, .2), late(.3, .3 * lid(-6))), .25)  # the hood is laid down


@sound('boss.snuffer.rest', 1, -23, most=1, **BIG)
def _(k): return room(mix(.6 * swell(horn(1.4, 62, 0, -7), .2), late(.8, .7 * shutter(-4)), late(1.05, .6 * lid(-5))), .18)


@sound('boss.snuffer.lit', 3, -17, spread=.01, most=3, **BIG)
def _(k): return mix(.6 * cut(src('match-light'), .7), .8 * bell('kalimba', (A4, D5, FS5)[k], 1.4), late(.07, .5 * bell('kalimba', (D5, FS5, A5)[k], 1.4)))


@sound('boss.snuffer.out', 1, -24, spread=.06, most=3, gap=.02, **BIG)
def _(k): return mix(cut(low(src('blow-puff'), 5000), .5), .5 * air(.5, 1500, 500, 417))
