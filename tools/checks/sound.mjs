// The balance of the sound, listened to by a recorder instead of a loudspeaker. Levels are decided in src/audio/mix.ts.
export default {
  'a warning is heard through a crowd, and nothing distorts': async () => {
    const { mixer, sounds } = fun, RATE = 48000, live = window.AudioContext;
    if (mixer.ctx) return 'Sound had started before this check, so it could not be recorded';
    const ctx = new OfflineAudioContext(2, 4 * RATE, RATE);
    Object.defineProperty(ctx, 'state', { get: () => 'running' }); // the recording pauses for each step, which the game must not notice
    window.AudioContext = function () { return ctx; };
    mixer.wake();
    window.AudioContext = live;
    for (let i = 0; i < 400 && !sounds.ready; i++) await new Promise((r) => setTimeout(r, 50));
    if (!sounds.ready) return 'The sound effects did not load within 20 seconds';
    const names = sounds.list.map((s) => s.name), warning = names.find((n) => n.startsWith('warn.'));
    if (!warning) return 'There is no sound whose name begins with "warn."';
    const crowd = names.filter((n) => /^(hit|break|step|boss|swing|slam|enemy)/.test(n));
    // the same crowd twice, from second 0 and from second 2; the second time a warning speaks over it, on a track that is then silenced
    let lost = '';
    const at = (t, run) => void ctx.suspend(t).then(() => { run(); OfflineAudioContext.prototype.resume.call(ctx); });
    for (let i = 0; i < 160; i++) at(i / 40 + 0.005, () => sounds.play(crowd[(i * 7) % crowd.length], { take: 0 }));
    at(2.02, () => {
      mixer.ahead.gain.value = 0; // only what gives way is recorded
      sounds.play(warning, { take: 0 });
      if (!sounds.voices.some((v) => v.name === warning)) lost = 'The warning was dropped in the crowd';
    });
    at(2.3, () => { if (!sounds.voices.some((v) => v.name === warning)) lost ||= 'The warning was cut off by the crowd'; });
    const heard = (await ctx.startRendering()).getChannelData(0), loud = (a, b) => 10 * Math.log10(heard.subarray(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0) / ((b - a) * RATE));
    if (lost) return lost;
    const peak = heard.reduce((m, v) => Math.max(m, Math.abs(v)), 0), before = loud(1.2, 1.9), during = loud(2.12, 2.6);
    if (peak > 0.95) return `A crowd of effects reaches ${peak.toFixed(2)} of full level, so it may distort`;
    if (before < -40) return 'The crowd of effects was almost silent';
    if (before - during < 3) return `Other effects dropped by only ${(before - during).toFixed(1)} dB while a warning sounded`;
  },
  // Noah heard the first version as "static and very sharp": the air was nearly pure noise
  'the air of every map is warm, also in a storm': async () => {
    const RATE = 44100, SECONDS = 4, bad = [], beds = ['autumn', 'bellfrost', 'moonwater', 'reach', 'glasswood'], luck = Math.random;
    let n = 7919;
    Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; // the same wind every time: four seconds of an unlucky one can hiss
    const power = async (buffer, above) => {
      const c = new OfflineAudioContext(1, buffer.length, RATE), src = new AudioBufferSourceNode(c, { buffer }), cut = () => new BiquadFilterNode(c, { type: 'highpass', frequency: above });
      src.connect(cut()).connect(cut()).connect(c.destination);
      src.start();
      return (await c.startRendering()).getChannelData(0).reduce((n, v) => n + v * v, 1e-9);
    };
    try {
      for (const id of beds) {
        const ctx = new OfflineAudioContext(1, SECONDS * RATE, RATE), air = new fun.Ambience(ctx, ctx.destination);
        for (let t = 0; t < SECONDS; t += 0.1) void ctx.suspend(t).then(async () => {
          air.update(t + 5, id, { x: -18, z: 12 }, 0, false, { rain: 1, gust: 1, night: 1 });
          for (let i = 0; t === 0 && i < 400 && !air.ready; i++) await new Promise((r) => setTimeout(r, 50));
          void ctx.resume();
        });
        const heard = await ctx.startRendering(), all = await power(heard, 40), share = (await power(heard, 3000)) / all;
        if (all < 0.01) bad.push(`${id} is silent`);
        if (share > 0.04) bad.push(`${id} has ${(share * 100).toFixed(0)}% of its sound above 3 kHz, where it hisses (at most 4%)`);
      }
    } finally { Math.random = luck; }
    return bad.join('; ');
  },
};
