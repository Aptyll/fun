"""The Great Snuffer, the last boss: a walking lamp of copper and brass, with wooden shutters, a flame inside and a horn that breathes light in.

The Gatewarden is iron, gears and a growling motor. This one never growls: copper rings, wood claps, and a horn draws breath.
Like the enemies in foes.py it is kept dark and round, because Noah found the first sounds sharp and like static.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/snuffer/poses.ts. src/boss/snuffer/sounds.ts plays them.
"""
import numpy as np

from foes import D4, FS4, grow, hush, quicken, sound, steps, swell, tone
from kit import SR, bell, bend, cut, high, late, low, mix, room, skip, src, thump
from recipes import A4, A5, B5, BIG, D5, D6, E5, FS5


def copper(k=0, seconds=1.2):
    """A struck copper hood: big, hollow, ringing."""
    return cut(mix(.6 * low(bend(src('pot-clang'), -10 + k), 2600), .8 * bend(src('note-handpan'), k), .5 * bend(src('note-handpan'), -7 + k)), seconds)


def shutter(k=0): return low(mix(cut(bend(src('cupboard-shut'), -3 + k), .3), .5 * cut(bend(src('tock-wood'), -9 + k), .15)), 3400)
def lid(k=0): return low(cut(bend(src('pot_lid-set'), -7 + k), .5), 2800)
def glow(notes, seconds): return mix(*[late(.05 * i, .5 * bell('vibraphone', n, seconds)) for i, n in enumerate(notes)])


def horn(seconds, note, start, end):
    """The horn as air goes through it: a round tone. `start` and `end` bend it, in semitones."""
    return mix(tone(seconds, note + start, note + end, 1, (1, .45, .25, .12, .06)), .25 * hush(seconds, 300, 600, int(note)))


# ---------------------------------------------------------------- warnings
@sound('warn.snuffer.snuff', 1, -20, most=1, **BIG)
def _(k):  # the hood goes up on its chain, heave by heave, ringing higher
    return mix(quicken(1.1, 5, lambda i, f: mix(.5 * lid(6 * f), .8 * bell('handpan', (50, 54, 57, 62, 66)[i], .5)), .8), .5 * grow(horn(1.1, 50, 0, 7), 1.1))


@sound('warn.snuffer.sweep', 1, -20, most=1, **BIG)
def _(k):  # the rim is drawn back over the floor: a low note that sinks, then hangs
    return mix(.9 * grow(tone(1.0, 64, 52, .8, (1, .5, .3, .15)), 1.0), .5 * bell('handpan', 57, .8), late(.5, .5 * bell('handpan', 50, .6)))


@sound('warn.snuffer.glare', 1, -20, most=1, gap=.3, **BIG)
def _(k):  # four shutters clap open one after another while the light behind them swells
    return mix(*[late(.27 * i, (.6 + .13 * i) * mix(shutter(2 * i), .5 * bell('vibraphone', (D4, FS4, A4, D5)[i], .7))) for i in range(4)], .35 * grow(tone(1.13, 62, 69, 1, (1, .15)), 1.13))


@sound('warn.snuffer.sparks', 1, -22, most=1, **BIG)
def _(k):  # sparks gather in the roof: a small tune, wound tighter
    return mix(steps(.98, (D5, FS5, A5, B5, D6), 'celesta', .4, .8), .25 * grow(tone(1.0, 62, 74, 1, (1, .1)), 1.0))


@sound('warn.snuffer.spark', 3, -24, spread=.03, most=3, gap=.08, **BIG)
def _(k):  # one spark coming down: a small falling note
    return mix(.8 * grow(tone(.94, 79 + k, 67 + k, 1.5, (1, .08)), .94), .3 * bell('celesta', (A5, B5, D6)[k], .3))


@sound('warn.snuffer.draw', 1, -19, most=1, **BIG)
def _(k):  # the horn breathes in, long and rising, and the shutters knock
    return mix(.9 * grow(horn(2.42, 50, 0, 12), 2.42), .3 * grow(hush(2.4, 300, 900, 406), 2.42), .4 * quicken(2.35, 8, lambda i, f: shutter(5 * f - 2), .75))


@sound('warn.snuffer.hush', 1, -20, most=1, **BIG)
def _(k):  # three falling notes, one for each lamp, and everything holds its breath
    return mix(*[late(.42 * i, bell('vibraphone', n, 1.5 - .42 * i)) for i, n in enumerate((D5, A4, FS4))], .4 * grow(horn(1.48, 57, 5, -2), 1.48))


# ---------------------------------------------------------------- blows
@sound('boss.snuffer.snuff', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.5 * thump(120, 45, .35), copper(k - 2), .5 * low(cut(high(src('break-rock'), 120), .5), 900), late(.12, .3 * copper(k + 5, .7))), .2)


@sound('boss.snuffer.sweep', 2, -17, spread=.04, most=1, **BIG)
def _(k): return mix(.8 * low(bend(skip(src('whoosh_big-gust'), .42), -4 - k), 1100), .4 * swell(copper(k, .7), .3))


@sound('boss.snuffer.glare', 2, -16, spread=.02, most=1, gap=.2, **BIG)
def _(k): return room(mix(.6 * low(bend(skip(src('fire-whoosh'), .3), -4), 1200), .5 * shutter(-3), .8 * glow((D5, A4, FS5), .9), .4 * thump(170, 80, .15)), .16)


@sound('boss.snuffer.spark', 3, -21, spread=.06, most=3, gap=.05, **BIG)
def _(k): return mix(.6 * thump(220, 110, .08), .5 * bell('celesta', (D5, E5, FS5)[k], .4), .25 * hush(.3, 900, 400, 410 + k))


@sound('boss.snuffer.draw', 1, -14, most=1, **BIG)
def _(k):  # it lets go of everything it breathed in
    return room(mix(.5 * thump(120, 45, .4), .5 * cut(low(src('fire-whoosh'), 1100), 1.3), .7 * cut(horn(1.1, 57, 0, -9), 1.0), .6 * copper(-2)), .22)


@sound('boss.snuffer.hush', 1, -17, most=1, **BIG)
def _(k):  # its shutters lock, clap, clap, clap
    return room(mix(*[late(.13 * i, mix(.7 * shutter(-2 - 2 * i), .7 * bell('handpan', (57, 54, 50)[i], .5))) for i in range(3)], late(.4, .4 * lid(-3)), .6 * bell('handpan', 45, .9)), .24)


@sound('boss.snuffer.dazzle', 1, -15, most=1, **BIG)
def _(k):  # too much light to hold: everything flies open on a warm chord
    return room(mix(*[late(.1 * i, .7 * shutter(2 * i)) for i in range(3)], .4 * low(skip(src('fire-whoosh'), .3), 1100), late(.1, 1.2 * glow((D4, A4, D5, FS5), 2.2))), .26)


@sound('boss.snuffer.wave', 1, -23, spread=.02, most=3, **BIG)
def _(k): return mix(.15 * hush(1.4, 350, 900, 413), .8 * swell(copper(-3, 1.3), .3), .3 * thump(130, 70, .2))


@sound('boss.step.snuffer', 3, -23, spread=.05, most=2, gap=.08, **BIG)
def _(k): return room(mix(.5 * thump(120, 65, .13), .5 * low(cut(copper(k - 3), .35), 1200), .4 * low(cut(bend(src('floor-creak'), -5 + k), .25), 1200)), .1)


@sound('boss.snuffer.land', 1, -14, most=1, **BIG)
def _(k): return room(mix(.5 * thump(115, 45, .35), copper(-3), late(.14, .5 * shutter(-3)), late(.28, .4 * shutter(0))), .2)


# ---------------------------------------------------------------- moods and lamps
@sound('boss.snuffer.wake', 1, -18, most=1, **BIG)
def _(k):  # a flame catches, the shutters blink, it stands up
    return room(mix(.4 * low(bend(cut(src('gas_stove-ignite'), 1.2), -5), 1200), *[late(t, .6 * shutter(p)) for t, p in ((.5, 0), (.72, 3), (1.05, -2))], late(.7, .6 * swell(horn(1.0, 57, -7, 0), .7)), late(1.2, .5 * copper(-4))), .18)


@sound('boss.snuffer.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.4 * low(skip(src('fire-whoosh'), .3), 1100), copper(0), *[late(.15 + .16 * i, .5 * shutter(2 * i)) for i in range(3)], .4 * thump(120, 45, .3)), .22)


@sound('boss.snuffer.calm', 1, -18, most=1, **BIG)
def _(k):  # a long breath out, and it opens for good
    return room(mix(.6 * swell(horn(2.0, 57, 0, -7), .25), *[late(1.0 + .35 * i, .3 * shutter(-2 * i)) for i in range(3)], *[late(1.3 + .16 * i, .5 * bell('vibraphone', n, 2.8)) for i, n in enumerate((D4, A4, D5, FS5))]), .28)


@sound('boss.snuffer.set', 1, -19, most=1, **BIG)
def _(k): return room(mix(.8 * copper(-5, 1.5), .3 * thump(110, 60, .2), late(.3, .3 * lid(-6))), .25)  # the hood is laid down


@sound('boss.snuffer.rest', 1, -23, most=1, **BIG)
def _(k): return room(mix(.6 * swell(horn(1.4, 57, 0, -7), .2), late(.8, .6 * shutter(-4)), late(1.1, .5 * lid(-3))), .16)


@sound('boss.snuffer.lit', 3, -17, spread=.01, most=3, **BIG)
def _(k): return mix(.8 * bell('kalimba', (A4, D5, FS5)[k], 1.4), late(.09, .6 * bell('kalimba', (D5, FS5, A5)[k], 1.4)), .2 * low(cut(src('match-light'), .5), 1500))


@sound('boss.snuffer.out', 1, -24, spread=.06, most=3, gap=.02, **BIG)
def _(k): return mix(low(cut(bend(src('blow-puff'), -5), .5), 1200), .4 * tone(.4, 62, 52, 1, (1, .2)) * np.linspace(1, 0, int(.4 * SR)))