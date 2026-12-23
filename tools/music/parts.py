"""Things the map themes share: phrasing, string beds, bass lines and a warm starting point for the mixing desk."""
from engine import Clock, bell, highpass, lowpass, shelf
from notation import pad


class Form:
    """The sections of a piece in order: [(name, bars)]. Knows where every bar begins."""

    def __init__(self, bar, sections):
        self.bar, self.at, b = bar, {}, 0
        for name, n in sections:
            self.at[name] = b
            b += n * bar
        self.end = b

    def __call__(self, section, n=1):
        return self.at[section] + (n - 1) * self.bar

    def clock(self, phrases, start, last):
        """phrases: [(section, bar, bpm, ease)]. Each phrase settles to bpm * ease just before its first bar, then moves on."""
        p = [(0, start)]
        for s, n, bpm, ease in phrases:
            e = self(s, n)
            p += [(e - 2.5, p[-1][1]), (e - .3, bpm * ease), (e + 1.5, bpm)]
        return Clock(sorted([*p, (self.end, last)]), self.end)


def touch(notes, vel, bar, strong=(0,), lift=.010):
    """Finger weight for a sung line: strong beats lead, higher and longer notes carry a little more."""
    top = max(n[2] for n in notes)
    return [(b, d, n, vel * (1 - lift * (top - n)) * (1 if b % bar in strong else .9) * (1.03 if d >= 2 else 1)) for b, d, n in notes]


def ring_in_bar(notes, bar, over=.25):
    """Lets each note ring to the bar line, but not into the next chord."""
    return [(b, min(d, (int(b + .05) // bar + 1) * bar - b + over), n, v) for b, d, n, v in notes]


def bed(s, held, names, start, dyn, bar, ranges=((47, 57), (55, 64), (62, 69))):
    for i, l in enumerate(pad([(held[n], 1) for n in names], start, ranges, bar=bar)):
        s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, dyn, early=.14, shape=.10)


def roots(s, voicings, names, start, dyn, bar):
    n = []
    for i, k in enumerate(names):
        r = voicings[k][0] - 12
        r += 12 if r < 28 else 0
        if n and n[-1][2] == r and n[-1][1] < 2 * bar:
            n[-1] = (n[-1][0], n[-1][1] + bar, r)
        else:
            n.append((start + bar * i, bar, r))
    s.line('bass', 'basses', n, dyn, early=.10, shape=.08)


strings = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 9000, 2)
DESK = {
    'piano': dict(pan=.04, width=.8, send=-9, eq=lambda x: shelf(bell(highpass(x, 60), 300, -1.5, .8), 4000, 1.5, 'high')),
    'piano low': dict(pan=.04, width=.85, send=-12, eq=lambda x: bell(highpass(x, 38), 180, -2, .8)),
    'guitar': dict(pan=-.22, width=.8, send=-13, eq=lambda x: bell(highpass(x, 75), 220, -2, .9)),
    'celesta': dict(pan=-.30, width=.7, send=-6, eq=lambda x: lowpass(highpass(x, 300), 6000, 2)),
    'marimba': dict(pan=.28, width=.7, send=-9, eq=lambda x: lowpass(highpass(x, 90), 5000)),
    'harp': dict(pan=.34, width=.6, send=-9, eq=lambda x: highpass(x, 75)),
    'pizzicato': dict(pan=.18, width=.7, send=-10, eq=lambda x: lowpass(highpass(x, 60), 4500)),
    'oboe': dict(pan=.14, send=-7, eq=lambda x: lowpass(bell(highpass(x, 200), 2900, -3, .9), 9000)),
    'clarinet': dict(pan=.16, send=-8, eq=lambda x: bell(highpass(x, 130), 1500, -1.5, .9)),
    'flute': dict(pan=-.12, send=-7, eq=lambda x: bell(highpass(x, 200), 3200, -2.5, .9)),
    'horn': dict(pan=-.32, width=.7, send=-6, eq=lambda x: lowpass(highpass(x, 100), 3200)),
    'violins': dict(pan=-.16, width=.9, send=-8, eq=strings),
    'violins high': dict(pan=.08, width=1.1, send=-6, eq=lambda x: lowpass(strings(x), 6500)),
    'cello': dict(pan=.20, width=.8, send=-9, eq=lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6500, 2)),
    'pad0': dict(pan=.20, width=.9, send=-8, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)),
    'pad1': dict(pan=-.10, width=1.1, send=-8, eq=strings),
    'pad2': dict(pan=-.28, width=1.1, send=-8, eq=strings),
    'bass': dict(pan=.1, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1200)),
    'drum': dict(pan=.05, width=.6, send=-9, eq=lambda x: lowpass(highpass(x, 40), 900)),
    'glow': dict(width=1.2, send=-7, eq=lambda x: lowpass(highpass(x, 200), 5000)),
}
# Loudness each part should have while it plays, in LUFS before mastering.
BALANCE = {'piano': -25, 'piano low': -31, 'guitar': -28, 'celesta': -35, 'marimba': -31, 'harp': -30, 'pizzicato': -33, 'oboe': -25, 'clarinet': -25, 'flute': -25.5, 'horn': -28,
           'violins': -23, 'violins high': -30, 'cello': -25, 'pad0': -34, 'pad1': -34, 'pad2': -34, 'bass': -32, 'drum': -35, 'glow': -38}
