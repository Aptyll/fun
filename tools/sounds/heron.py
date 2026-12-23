"""The Thirsty Heron, Moonwater's boss: a brass watering can on legs, with water inside.

Its sign is the water gong: a brass bowl that is struck and dipped, so its note bends. Around it a hollow can, soft wings, and water heard from under the surface.
The Padcroak has the bubbles and the Snuffer the copper, so neither is used here. Like the others it is kept dark and round, because Noah found the first
sounds sharp and like static: the gong carries every sound, and water only colours it.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/heron/poses.ts, or SURGE in tuning.ts. src/boss/sounds.ts plays them.
"""
import numpy as np

from foes import D4, FS4, glide, grow, hush, quicken, shiver, sound, swell, tone
from kit import SR, bell, bend, cut, late, low, mix, room, skip, src, thump
from recipes import A4, BIG, D5, FS5

A3, D3 = 57, 50


def bowl(note, seconds, start=0, end=0, power=1.0):
    """The water gong: rings at `note` and slides between two offsets as it goes under or comes up."""
    ring = np.concatenate([low(bend(src('note-singing_bowl'), note - 57), 2600), np.zeros(SR)])
    return glide(ring / np.abs(ring).max(), seconds, start, end, power)


def can(k=0, seconds=.5): return mix(low(cut(bend(src('saucepan-hit'), -8 + k), seconds), 2200), .4 * cut(bell('handpan', D4 + k, seconds), seconds))
def water(name, seconds, start=0., hz=1000): return cut(low(skip(src(name), start), hz), seconds)
def splash(k=0, hz=1300): return low(bend(src(['splash-plunge', 'splash-small'][k % 2]), -5), hz)
def wing(k=0): return low(cut(bend(src('wings-flap'), -9 + k), .4), 1100)


# ---------------------------------------------------------------- warnings
@sound('warn.heron.stab', 2, -20, spread=.02, most=1, **BIG)
def _(k):  # the neck draws back, ring over ring, then one note hangs
    return mix(quicken(.6, 4, lambda i, f: .7 * can(2 + 3 * i + k, .16), .8), .9 * grow(bowl(D4 + 2 * k, .86, -5, 2), .86))


@sound('warn.heron.beat', 1, -20, most=1, **BIG)
def _(k):  # both wings go up in three heaves over a low note
    return mix(*[late(t, .8 * wing(i)) for i, t in enumerate((0, .3, .58))], .8 * grow(tone(1.05, D3 - 5, D3 + 2, 1, (1, .5, .25)), 1.05))


@sound('warn.heron.jet', 1, -19, most=1, **BIG)
def _(k):  # pressure: water forced up a pipe, its note climbing an octave with a tremble
    return mix(.9 * grow(shiver(tone(1.0, A3, A4, 1.4, (1, .4, .2, .1)), 6, 14, .5), 1.0), .5 * bowl(A3, 1.0, 0, 5))


@sound('warn.heron.fly', 1, -21, most=1, **BIG)
def _(k): return mix(*[late(t, (.6 + .15 * i) * mix(wing(i), .5 * bell('handpan', n, .4))) for i, (t, n) in enumerate(((0, D3), (.27, A3), (.5, D4)))])  # it gathers itself in three beats


@sound('warn.heron.dive', 1, -19, most=1, gap=.3, **BIG)
def _(k):  # something large comes down: a falling note over a sinking gong
    return mix(.8 * grow(tone(1.0, 76, 60, 1.5, (1, .12)), 1.0), .7 * grow(bowl(D4, 1.0, 5, -7), 1.0))


@sound('warn.heron.pour', 1, -22, most=1, **BIG)
def _(k): return mix(.6 * can(-3), .8 * grow(bowl(A3, .7, 0, -5), .7), .35 * grow(water('water-pour', .7, .3, 900), .7))  # the can tips


@sound('warn.heron.surge', 1, -18, most=1, **BIG)
def _(k):  # the long one: four strokes on the gong, each higher and sooner, with a deep tremble under them
    strokes = [late(t, g * bowl(n, 2.3 - t, 0, 1)) for t, g, n in ((0, .6, D4), (.75, .7, 64), (1.35, .85, FS4), (1.8, 1, A4))]
    return mix(*strokes, .5 * grow(shiver(tone(2.3, D3 - 12, D3, 1, (1, .6, .4, .2)), 3, 12, .7), 2.3))[:int(2.31 * SR)]


@sound('warn.heron.drink', 1, -22, most=1, **BIG)
def _(k): return mix(.8 * grow(bowl(FS4, .8, 2, -8), .8), .3 * grow(tone(.8, D4, A3, 1, (1, .3)), .8))  # its bill goes under


# ---------------------------------------------------------------- blows
@sound('boss.heron.stab', 3, -16, spread=.04, most=2, **BIG)
def _(k): return room(mix(.5 * thump(170, 70, .14), .8 * can(3 + 2 * k, .35), .35 * splash(1)), .12)


@sound('boss.heron.beat', 2, -16, spread=.03, most=1, **BIG)
def _(k): return room(mix(.7 * low(bend(skip(src('whoosh_big-gust'), .3), -5 - k), 900), .9 * wing(-3), .45 * thump(130, 60, .2)), .12)


@sound('boss.heron.jet', 2, -17, spread=.02, most=1, **BIG)
def _(k):  # as long as the sweep: a round, running note, with the water dark behind it
    return room(mix(.8 * swell(shiver(tone(1.05, A4, D4, 1, (1, .4, .2)), 13, 9, .4), .3), .4 * bowl(A4, .9, 2, -5), .45 * water('faucet-run', 1.05, .3 + .6 * k, 900)), .12)


@sound('boss.heron.fly', 1, -18, most=1, **BIG)
def _(k): return mix(wing(-4), late(.28, .8 * wing(-2)), late(.56, .5 * wing(0)), .5 * bowl(D4, .8, -5, 2), .3 * splash(1))


@sound('boss.heron.dive', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.5 * thump(120, 45, .35), .6 * splash(0), .6 * can(-5), .6 * bowl(D4, 1.1, 0, -6 - k)), .18)


@sound('boss.heron.stuck', 1, -13, most=1, **BIG)
def _(k):  # brass into stone, and it quivers: the good moment
    return room(mix(.5 * thump(140, 50, .3), .4 * low(cut(src('break-rock'), .4), 900), .7 * can(2, .7), late(.05, shiver(bowl(A4, 1.3, 0, -1), 18, 7, .8))), .2)


@sound('boss.heron.free', 1, -19, most=1, **BIG)
def _(k): return room(mix(.7 * can(6, .4), late(.05, .7 * bowl(D4, .8, -3, 5))), .12)


@sound('boss.heron.pour', 1, -18, most=1, **BIG)
def _(k): return room(mix(.8 * bowl(A3, 2.2, 3, -7), .5 * swell(water('stream-river', 2.3, 0, 800), .3), late(.4, .4 * bowl(D4, 1.7, 2, -6))), .12)


@sound('boss.heron.surge', 1, -13, most=1, **BIG)
def _(k):  # the whole court is struck at once
    return room(mix(.6 * thump(115, 42, .45), .55 * splash(0, 1100), .8 * bowl(D4, 2.0, 0, -4), .6 * bowl(A4, 1.6, 0, -4)), .25)


@sound('boss.heron.drink', 1, -20, most=1, **BIG)
def _(k): return mix(*[late(.8 * i, .8 * cut(bowl(n, .6, -5, 3), .55)) for i, n in enumerate((D4, 64, FS4, 67, A4))], .4 * tone(4.0, D3, A3, 1, (1, .4)))  # five gulps, each higher: the can fills up


@sound('boss.heron.choke', 1, -15, most=1, **BIG)
def _(k): return room(mix(*[late(t, g * can(p, .4)) for t, g, p in ((0, 1, 0), (.14, .7, 4), (.28, .8, -2), (.45, .5, 2))], .7 * bowl(D4, 1.0, 6, -6), .3 * splash(1)), .16)


@sound('boss.heron.cough', 2, -20, spread=.04, most=1, **BIG)
def _(k): return mix(.7 * can(3 + 3 * k, .3), .6 * bowl(A3, .45, 5, -3), .25 * splash(1))


@sound('boss.heron.wave', 2, -23, spread=.02, most=2, **BIG)
def _(k): return mix(.8 * swell(bowl(D4, 1.3, 0, -4), .3), .3 * hush(1.2, 300, 600, 505 + k))


@sound('boss.step.heron', 3, -25, spread=.05, most=2, gap=.3, **BIG)
def _(k): return mix(.7 * can(5 + 2 * k, .16), .4 * thump(140, 80, .08))


@sound('boss.heron.land', 1, -15, most=1, **BIG)
def _(k): return room(mix(.5 * thump(120, 48, .3), .5 * splash(0), .7 * can(-4)), .16)


# ---------------------------------------------------------------- moods
@sound('boss.heron.wake', 1, -18, most=1, **BIG)
def _(k):  # an empty can stirs, its note rises, the wings come open
    return room(mix(.6 * can(-5), late(.3, .8 * grow(bowl(D4, 1.2, -7, 0), 1.2)), late(.9, .8 * wing(-2)), late(1.2, .8 * wing(0))), .16)


@sound('boss.heron.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.5 * thump(120, 45, .35), .5 * splash(0), .7 * can(-6, .8), .9 * bowl(A3, 1.8, 7, -5)), .2)


@sound('boss.heron.calm', 1, -18, most=1, **BIG)
def _(k):  # the gong comes up out of the water and at last holds its note
    return room(mix(.8 * bowl(D4, 2.6, -7, 0, .5), *[late(1.2 + .22 * i, .4 * bell('harp', n, 2.4)) for i, n in enumerate((A3, D4, FS4, A4))]), .25)


@sound('boss.heron.fount', 1, -18, most=1, **BIG)
def _(k):  # water for everyone
    return room(mix(.6 * bowl(D4, 3.2), .25 * swell(water('stream-brook', 3.4, 0, 1100), .2), *[late(.25 + .2 * i, .5 * bell('harp', n, 2.6)) for i, n in enumerate((D4, FS4, A4, D5, FS5))]), .25)


@sound('boss.heron.rest', 1, -23, most=1, **BIG)
def _(k): return room(mix(.7 * bowl(A3, 1.7, 0, -7), late(.5, .5 * wing(-3)), late(1.0, .5 * can(-6))), .16)
