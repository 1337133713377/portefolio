// Le moteur audio : « Néons de minuit », le faux morceau des captures de REKA, devenu vrai.
// Aucun fichier son : batterie, basse, accords, voix et 8-bit sont synthétisés en direct (Web Audio).
// Six pistes, une par projet (voir js/config.js), plus un Master.
(() => {
  const BPM = 112;
  const STEP = 60 / BPM / 4;            // une double croche, en secondes
  const BARS = 16, LOOP = BARS * 16;
  const SWING = 0.16;                   // les doubles croches paires arrivent un peu en retard
  const ROLES = ['drums', 'bass', 'chords', 'bed', 'voice', 'chip'];

  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const toGain = (db) => (db <= -60 ? 0 : 10 ** (db / 20));
  const toDb = (amp) => (amp > 0.001 ? 20 * Math.log10(amp) : -60);
  // Hasard reproductible : le grain du vinyle est le même à chaque visite (et à chaque mesure).
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- Partition ---------- */
  // Un accord toutes les deux mesures. root : note de basse ; sub : note de passage de la basse
  // (septième des accords mineurs, sixte des majeurs) ; notes : accord ; air : notes tenues du fond.
  const CHORDS = [
    { root: 38, sub: 10, notes: [53, 57, 60, 64], air: [76, 81] },           // ré mineur 9
    { root: 34, sub: 9, notes: [53, 57, 60, 62], air: [74, 81] },            // si♭ majeur 9
    { root: 41, sub: 9, notes: [52, 55, 57, 60], air: [72, 79] },            // fa majeur 9
    { root: 36, sub: 9, notes: [52, 55, 57, 62], air: [74, 79] },            // do 6/9
    { root: 31, sub: 10, notes: [53, 57, 58, 62], air: [74, 81] },           // sol mineur 9
    { root: 33, sub: 10, notes: [52, 55, 57, 60], air: [76, 79] },           // la mineur 7
    { root: 34, sub: 9, notes: [53, 57, 60, 62], air: [77, 84] },            // si♭ majeur 9
    { root: 33, sub: 10, notes: [52, 55, 57, 62], turn: [52, 55, 57, 61], air: [76, 81] },   // la 7 sus4, puis la 7
  ];
  // Basse : [pas, demi-tons au-dessus de la fondamentale, durée en pas] sur deux mesures ('s' = note de passage).
  const BASS = [
    [0, 0, 2], [3, 0, 1], [6, 12, 1], [8, 0, 2], [11, 0, 1], [14, 12, 1],
    [16, 0, 2], [19, 0, 1], [22, 12, 1], [24, 0, 1], [26, 7, 1], [27, 's', 1], [28, 12, 2], [30, 7, 1],
  ];
  // Voix : [pas, note, durée, voyelle] sur deux mesures, un motif par accord.
  const VOICE = [
    [[2, 69, 2, 'a'], [5, 69, 1, 'e'], [6, 67, 2, 'o'], [8, 69, 2, 'a'], [11, 72, 3, 'i'], [14, 69, 2, 'a'], [18, 67, 2, 'o'], [21, 65, 1, 'e'], [22, 62, 5, 'u']],
    [[18, 62, 2, 'o'], [20, 65, 2, 'a'], [22, 67, 5, 'o']],
    [[2, 72, 2, 'a'], [5, 72, 1, 'e'], [6, 69, 2, 'o'], [8, 72, 2, 'a'], [11, 74, 3, 'i'], [14, 72, 2, 'a'], [18, 69, 2, 'o'], [21, 67, 1, 'e'], [22, 64, 5, 'u']],
    [[18, 67, 2, 'a'], [20, 69, 2, 'e'], [22, 67, 6, 'o']],
    [[0, 74, 6, 'a'], [6, 72, 2, 'e'], [8, 70, 6, 'o'], [16, 69, 3, 'a'], [19, 70, 3, 'e'], [22, 72, 6, 'a']],
    [[0, 72, 6, 'o'], [6, 70, 2, 'e'], [8, 69, 8, 'u'], [22, 67, 2, 'e'], [24, 69, 5, 'a']],
    [[0, 74, 6, 'a'], [6, 76, 2, 'e'], [8, 77, 6, 'i'], [16, 76, 3, 'a'], [19, 74, 3, 'o'], [22, 72, 6, 'a']],
    [[0, 74, 10, 'o'], [16, 73, 10, 'a']],
  ];
  // Deuxième voix : une tierce plus bas dans la gamme (la à la place sur l'accord de la 7).
  const THIRD = { 74: 70, 72: 69, 70: 67, 69: 65, 67: 64, 76: 72, 77: 74, 73: 69 };
  const VOWELS = {                       // trois formants par voyelle, en Hz
    a: [760, 1250, 2600], e: [480, 1850, 2550], i: [300, 2200, 2950], o: [440, 860, 2450], u: [330, 760, 2300],
  };
  const ARP = [0, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 0, 3, 2, 1, 2];   // ordre des notes de l'accord
  const ACCENT = [1, 0.5, 0.6, 1, 0.5, 0.6, 1, 0.5, 1, 0.5, 0.6, 1, 0.5, 0.6, 1, 0.7];

  /* ---------- Outils de synthèse ---------- */
  const noiseBuffer = (ctx, seconds, paint) => {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    paint(b.getChannelData(0));
    return b;
  };
  const impulse = (ctx) => {             // réverbération : du bruit qui s'éteint, de plus en plus sourd
    const seconds = 2.3, n = Math.ceil(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c), rnd = random(11 + c * 97);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n, k = 0.55 * (1 - t) ** 1.4 + 0.05;
        lp += k * ((rnd() * 2 - 1) - lp);
        d[i] = i < ctx.sampleRate * 0.014 ? 0 : lp * (1 - t) ** 3.2;
      }
    }
    return b;
  };
  const pulseWave = (ctx, duty) => {     // l'onde des vieilles consoles : un créneau à rapport cyclique réglable
    const n = 40, re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 1; i < n; i++) re[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    return ctx.createPeriodicWave(re, im);
  };
  const softClip = (ctx, drive) => {
    const s = ctx.createWaveShaper(), c = new Float32Array(1025);
    for (let i = 0; i < c.length; i++) c[i] = Math.tanh(((i / 512) - 1) * drive) / Math.tanh(drive);
    s.curve = c;
    s.oversample = '2x';
    return s;
  };

  /* ---------- La console : tranches, effets, Master ---------- */
  function createDesk(ctx) {
    const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };

    const bus = gain();
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx);
    const reverbIn = gain(), reverbCut = filter('highpass', 260);
    reverbIn.connect(reverbCut).connect(reverb).connect(bus);
    // écho ping-pong, calé sur la croche pointée
    const echoIn = gain(), left = ctx.createDelay(1), right = ctx.createDelay(1), back = gain(0.42), tone = filter('lowpass', 3200);
    left.delayTime.value = right.delayTime.value = STEP * 3;
    echoIn.connect(left).connect(pan(-0.7)).connect(bus);
    left.connect(right).connect(pan(0.7)).connect(bus);
    right.connect(tone).connect(back).connect(left);

    const strips = {};
    ROLES.forEach((id) => {
      const s = { dry: gain(), wet: gain(), echo: gain(), meter: ctx.createAnalyser() };
      s.meter.fftSize = 1024;
      s.dry.connect(bus); s.dry.connect(s.meter);
      s.wet.connect(reverbIn);
      s.echo.connect(echoIn);
      s.level = (g, at = 0) => [s.dry, s.wet, s.echo].forEach((n) => (at ? n.gain.setTargetAtTime(g, at, 0.012) : (n.gain.value = g)));
      strips[id] = s;
    });

    const lowCut = filter('highpass', 30), shine = filter('highshelf', 3600), master = gain(), limiter = ctx.createDynamicsCompressor(), trim = gain(0.35);
    Object.entries({ threshold: -9, knee: 9, ratio: 14, attack: 0.002, release: 0.18 }).forEach(([k, v]) => { limiter[k].value = v; });
    shine.gain.value = 4;
    // dernier garde-fou : transparent jusqu'à -3 dB, il arrondit ce que le limiteur laisse passer
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(4097), KNEE = 0.7, TOP = 0.95;
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 2, a = Math.abs(x);        // l'entrée est divisée par 2 juste avant
      curve[i] = Math.sign(x) * (a <= KNEE ? a : KNEE + (TOP - KNEE) * Math.tanh((a - KNEE) / (TOP - KNEE)));
    }
    ceiling.curve = curve;
    bus.connect(lowCut).connect(shine).connect(master).connect(limiter).connect(trim).connect(ceiling).connect(ctx.destination);
    const spectrum = ctx.createAnalyser();
    spectrum.fftSize = 4096;
    spectrum.smoothingTimeConstant = 0;
    ceiling.connect(spectrum);
    const split = ctx.createChannelSplitter(2), meters = [ctx.createAnalyser(), ctx.createAnalyser()];
    ceiling.connect(split);
    meters.forEach((m, i) => { m.fftSize = 1024; split.connect(m, i); });
    return { ctx, gain, filter, pan, strips, bus, reverbIn, echoIn, master, spectrum, meters };
  }

  /* ---------- Les six instruments ---------- */
  function createSong(desk) {
    const { ctx, gain, filter, pan, strips } = desk;
    const white = noiseBuffer(ctx, 2, (d) => { const r = random(3); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; });
    const osc = (type, f, t, end, detune = 0) => {
      const o = ctx.createOscillator();
      if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
      o.frequency.setValueAtTime(f, t);
      o.detune.value = detune;
      o.start(t); o.stop(end);
      return o;
    };
    // enveloppe : montée, tenue, extinction
    const env = (t, attack, peak, hold, release) => {
      const g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setTargetAtTime(0, t + attack + hold, release);
      return g;
    };
    const burst = (t, length, type, f, q, peak, ...outs) => {
      const s = ctx.createBufferSource(), b = filter(type, f, q), g = gain(0);
      s.buffer = white;
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      s.connect(b).connect(g);
      outs.forEach((o) => g.connect(o));
      s.start(t, (t * 7.3) % 1.5); s.stop(t + length + 0.02);
    };

    // « pompage » : à chaque temps, la grosse caisse creuse le reste du mix (la signature de la French touch)
    const pumps = [];
    const pump = (depth, out) => { const g = gain(1); g.connect(out); pumps.push([g, depth]); return g; };
    const duck = (t) => pumps.forEach(([g, depth]) => {
      g.gain.setTargetAtTime(depth, t, 0.006);
      g.gain.setTargetAtTime(1, t + 0.05, 0.095);
    });

    /* Batterie */
    const drums = strips.drums;
    const kick = (t, v) => {
      const o = osc('sine', 185, t, t + 0.55), g = gain(0);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.065);
      o.frequency.exponentialRampToValueAtTime(47, t + 0.3);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.4 * v, t + 0.002);
      g.gain.setTargetAtTime(0, t + 0.07, 0.085);
      o.connect(g).connect(drums.dry);
      burst(t, 0.016, 'highpass', 2200, 0.7, 0.12 * v, drums.dry);
    };
    const clapWet = gain(0.3); clapWet.connect(drums.wet);
    const clap = (t, v) => {
      [0, 0.011, 0.024].forEach((d, i) => burst(t + d, i === 2 ? 0.17 : 0.02, 'bandpass', 1650, 0.8, 0.6 * v, drums.dry, clapWet));
      burst(t, 0.09, 'bandpass', 330, 1.4, 0.3 * v, drums.dry);
    };
    const hatSide = [pan(-0.28), pan(0.2)];
    hatSide.forEach((p) => p.connect(drums.dry));
    const hat = (t, v, open) => burst(t, open ? 0.2 : 0.045, 'highpass', open ? 6800 : 8200, 0.8, 0.23 * v, open ? hatSide[1] : hatSide[0]);

    /* Basse */
    const bassDrive = softClip(ctx, 2.2), bassLevel = gain(0.62), bassPump = pump(0.5, strips.bass.dry);
    bassDrive.connect(bassLevel).connect(bassPump);
    const bass = (t, midi, length) => {
      const f = hz(midi), end = t + length + 0.2, lp = filter('lowpass', 200, 5), g = env(t, 0.005, 0.17, length - 0.03, 0.03);
      lp.frequency.setValueAtTime(210, t);
      lp.frequency.exponentialRampToValueAtTime(1250, t + 0.014);
      lp.frequency.setTargetAtTime(290, t + 0.02, 0.085);
      osc('sawtooth', f, t, end, -5).connect(lp);
      osc('square', f, t, end, 5).connect(lp);
      lp.connect(g).connect(bassDrive);
      const sub = env(t, 0.006, 0.105, length - 0.03, 0.035);
      osc('sine', f, t, end).connect(sub).connect(bassPump);
    };

    /* Accords : deux dents de scie par note, écartées à gauche et à droite, derrière un filtre qui s'ouvre et se ferme */
    const chordPump = pump(0.16, strips.chords.dry), sweepA = filter('lowpass', 600, 0.9), sweepB = filter('lowpass', 600, 0.6);
    const chordWet = gain(0.24); chordPump.connect(chordWet).connect(strips.chords.wet);
    sweepA.connect(sweepB).connect(chordPump);
    const wide = [pan(-0.65), pan(0.65)];
    wide.forEach((p) => p.connect(sweepA));
    const chord = (t, notes, length, peak) => notes.forEach((n, i) => {
      const g = env(t, 0.02, peak, length - 0.05, 0.05), g2 = env(t, 0.02, peak, length - 0.05, 0.05);
      osc('sawtooth', hz(n), t, t + length + 0.3, -8 - i).connect(g).connect(wide[0]);
      osc('sawtooth', hz(n), t, t + length + 0.3, 8 + i).connect(g2).connect(wide[1]);
    });
    const stabBand = filter('bandpass', 1500, 0.7), stabEcho = gain(0.5);
    stabBand.connect(strips.chords.dry); stabBand.connect(stabEcho).connect(strips.chords.echo);
    const stab = (t, notes, v) => notes.forEach((n, i) => osc('sawtooth', hz(n + 12), t, t + 0.3, i * 4 - 6).connect(env(t, 0.004, 0.05 * v, 0.05, 0.035)).connect(stabBand));
    const sweep = (bar) => 430 + 3000 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (bar + 3)) / BARS)) ** 1.35;

    /* Fond : vinyle, souffle et une note aiguë tenue */
    const bed = strips.bed, bedPump = pump(0.6, bed.dry), airWet = gain(0.7);
    const crackle = noiseBuffer(ctx, 5.3, (d) => {
      const r = random(42);
      for (let i = 0; i < d.length; i++) if (r() < 0.00034) {
        const a = (0.25 + 0.75 * r() ** 3) * (r() < 0.5 ? -1 : 1), len = 8 + r() * 40;
        for (let k = 0; k < len && i + k < d.length; k++) d[i + k] += a * Math.exp(-k / (len / 4)) * (r() * 2 - 1);
      }
    });
    const loop = (buffer, type, f, q, level) => {
      const s = ctx.createBufferSource(), b = filter(type, f, q), g = gain(level);
      s.buffer = buffer; s.loop = true;
      s.connect(b).connect(g).connect(bed.dry);
      s.start();
    };
    loop(crackle, 'bandpass', 2600, 0.35, 0.4);
    loop(white, 'bandpass', 3800, 0.4, 0.011);
    airWet.connect(bed.wet);
    const air = (t, [low, high], length) => [[low, 'triangle', 0.075], [high, 'sine', 0.032], [low + 12, 'sine', 0.03]].forEach(([n, type, peak], i) => {
      const g = env(t, 0.9, peak, length - 1.5, 0.45);
      osc(type, hz(n), t, t + length + 2.4, i * 3 - 3).connect(g);
      g.connect(bedPump); g.connect(airWet);
    });

    /* Voix : une dent de scie qui passe par trois formants, comme dans un vocodeur */
    const voiceIn = gain(1), voiceWet = gain(0.22), voiceEcho = gain(0.26), voiceOut = gain(0.4), voiceSum = gain(2.6), voiceSoft = softClip(ctx, 1.8);
    voiceSum.connect(voiceSoft).connect(voiceOut);
    const formants = [0, 1, 2].map((i) => {
      const b = filter('bandpass', VOWELS.a[i], [7, 10, 11][i]), g = gain([1, 0.75, 0.4][i]);
      voiceIn.connect(b).connect(g).connect(voiceSum);
      return b;
    });
    [strips.voice.dry, voiceWet, voiceEcho].forEach((n) => voiceOut.connect(n));
    voiceWet.connect(strips.voice.wet); voiceEcho.connect(strips.voice.echo);
    let lastNote = 69;
    const sing = (t, midi, length, vowel, harmony) => {
      VOWELS[vowel].forEach((f, i) => formants[i].frequency.setTargetAtTime(f, t, 0.022));
      (harmony ? [midi, midi - 12, harmony] : [midi, midi - 12]).forEach((n, i) => {
        const g = env(t, 0.012, [0.3, 0.2, 0.2][i], length - 0.05, 0.035);
        [-7, 7].forEach((d) => {
          const o = osc('sawtooth', hz(i ? n : lastNote), t, t + length + 0.25, d);
          if (!i) o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.045);
          o.connect(g);
        });
        g.connect(voiceIn);
      });
      burst(t, 0.022, 'highpass', 3600, 0.7, 0.05, strips.voice.dry);
      lastNote = midi;
    };

    /* 8-bit : arpège au créneau 25 %, et le tir du jeu */
    const pulse = pulseWave(ctx, 0.25), chip = strips.chip, chipEcho = gain(0.34);
    chipEcho.connect(chip.echo);
    const chipSide = [pan(-0.45), pan(0.45)];
    chipSide.forEach((p) => { p.connect(chip.dry); p.connect(chipEcho); });
    const blip = (t, midi, v, length = 0.075, side = 0) => {
      const g = env(t, 0.002, 0.42 * v, 0.014, length / 2);
      osc(pulse, hz(midi), t, t + length + 0.25).connect(g);
      g.connect(chipSide[side]);
    };
    const laser = (t, v = 1) => {
      const o = osc('square', 1760, t, t + 0.3), g = env(t, 0.002, 0.2 * v, 0.06, 0.05);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.2);
      o.connect(g); g.connect(chip.dry); g.connect(chipEcho);
    };

    /* La partition, pas à pas */
    function schedule(step, at) {
      const s = step % LOOP, bar = Math.floor(s / 16), q = s % 16, two = s % 32, index = Math.floor(s / 32), c = CHORDS[index];
      const t = at + (q % 2 ? STEP * SWING : 0);
      const fill = (bar === 7 || bar === 15) && q >= 12;

      if (q % 4 === 0) { duck(t); if (!fill) kick(t, 1); }
      if (q === 4 || q === 12) clap(t, 1);
      if (fill) burst(t, 0.09, 'bandpass', 1900, 0.8, 0.12 + 0.07 * (q - 12), drums.dry, clapWet);
      if (q % 4 === 2) hat(t, 1, true); else hat(t, q % 4 === 0 ? 0.35 : 0.55, false);

      BASS.forEach(([p, up, len]) => {
        if (p !== two) return;
        const turn = index === 7 && two === 30;             // la dernière note mène vers le ré du début
        bass(t, turn ? 37 : c.root + (up === 's' ? c.sub : up), len * STEP);
      });

      if (q === 0) {
        [sweepA, sweepB].forEach((f) => f.frequency.setTargetAtTime(sweep(bar + 0.5), t, STEP * 7));
        const notes = c.turn && two === 16 ? c.turn : c.notes;
        chord(t, notes, STEP * 16, 0.1);
      }
      if ([3, 6, 11, 19, 22, 30].includes(two)) stab(t, c.turn && two >= 16 ? c.turn : c.notes, two === 6 || two === 22 ? 1 : 0.7);

      if (two === 0) air(t, c.air, STEP * 32);
      VOICE[index].forEach(([p, n, len, v]) => { if (p === two) sing(t, n, len * STEP * 0.92, v, index === 7 ? 69 : index >= 4 ? THIRD[n] : 0); });

      const arpNote = (c.turn && two >= 16 ? c.turn : c.notes)[ARP[q]] + (bar % 4 === 3 && q > 7 ? 24 : 12);
      if (!(index % 2 === 0 && q % 3 === 1)) blip(t, arpNote, 0.62 * ACCENT[q], 0.075, q % 2);
      if (index === 3 && two === 28) laser(t, 0.8);
      if (index === 7 && (two === 24 || two === 28)) laser(t, 0.8);
    }

    // Une note claire, pour jouer l'activité GitHub par-dessus le morceau.
    const pluck = (t, midi, v, side, out) => {
      const p = pan(side), g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * v, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.01, 0.13);
      osc('triangle', hz(midi), t, t + 0.9).connect(g);
      osc('sine', hz(midi) * 3.01, t, t + 0.3).connect(env(t, 0.002, 0.05 * v, 0.005, 0.03)).connect(p);
      g.connect(p); p.connect(out); p.connect(desk.reverbIn);
    };
    // Un jack qu'on branche : un claquement sec, puis un petit ronflement de masse.
    const clunk = (t, out) => {
      burst(t, 0.03, 'bandpass', 2400, 1.2, 0.5, out);
      burst(t + 0.045, 0.05, 'bandpass', 900, 1.5, 0.6, out);
      const o = osc('sawtooth', 50, t + 0.05, t + 0.3), g = env(t + 0.05, 0.01, 0.06, 0.05, 0.05);
      o.connect(filter('lowpass', 400)).connect(g).connect(out);
    };
    return { schedule, laser, blip, pluck, clunk };
  }

  /* ---------- Lecture ---------- */
  const state = { playing: false, solo: null, master: -6, gain: {}, mute: {} };
  ROLES.forEach((r) => { state.gain[r] = 0; state.mute[r] = false; });
  const bell = new EventTarget();
  const changed = (what) => bell.dispatchEvent(new CustomEvent('change', { detail: what }));
  let desk = null, song = null, timer = 0, step = 0, next = 0, clip = null, stopping = 0, phraseBus = null, phraseTimer = 0;

  const audible = (r) => !state.mute[r] && (!state.solo || state.solo === r);
  const applyStrip = (r) => desk && desk.strips[r].level(audible(r) ? toGain(state.gain[r]) : 0, desk.ctx.currentTime || 0.0001);
  const applyAll = () => ROLES.forEach(applyStrip);

  function boot() {
    if (desk) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    try { navigator.audioSession.type = 'playback'; } catch (e) {}           // iPhone en mode silencieux : le morceau s'entend quand même
    desk = createDesk(new Ctx({ latencyHint: 'interactive' }));
    song = createSong(desk);
    clip = desk.gain(1);
    clip.connect(desk.bus);
    ROLES.forEach((r) => desk.strips[r].level(audible(r) ? toGain(state.gain[r]) : 0));
    desk.master.gain.value = 0;
  }
  const tick = () => {
    const late = Math.ceil((desk.ctx.currentTime - next) / STEP);
    if (late > 0) { step = (step + late) % LOOP; next += late * STEP; }      // page figée un instant : on saute les notes manquées
    while (next < desk.ctx.currentTime + 0.2) { song.schedule(step, next); step = (step + 1) % LOOP; next += STEP; }
  };
  async function play() {
    boot();
    clearTimeout(stopping);
    await desk.ctx.resume();
    const now = desk.ctx.currentTime;
    if (!timer) {
      next = Math.max(next, now + 0.06);
      tick();
      timer = setInterval(tick, 40);
    }
    desk.master.gain.cancelScheduledValues(now);
    desk.master.gain.setTargetAtTime(toGain(state.master), now, 0.03);
    state.playing = true;
    changed('playing');
  }
  function pause() {
    if (!state.playing) return;
    state.playing = false;
    clearInterval(timer); timer = 0;
    const now = desk.ctx.currentTime;
    desk.master.gain.cancelScheduledValues(now);
    desk.master.gain.setTargetAtTime(0, now, 0.03);
    stopping = setTimeout(() => { if (!state.playing) desk.ctx.suspend(); }, 260);
    changed('playing');
  }
  // Onglet masqué : le morceau s'arrête, puis reprend au retour.
  let resumeOnShow = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.playing) { resumeOnShow = true; pause(); }
    else if (!document.hidden && resumeOnShow) { resumeOnShow = false; play(); }
  });

  // Fait sonner quelque chose même si le morceau est à l'arrêt, puis rend la main.
  let awakeUntil = 0;
  async function wake(seconds) {
    boot();
    clearTimeout(stopping);
    await desk.ctx.resume();
    const now = desk.ctx.currentTime;
    if (!state.playing) {
      awakeUntil = Math.max(awakeUntil, now + seconds);
      desk.master.gain.cancelScheduledValues(now);
      desk.master.gain.setTargetAtTime(toGain(state.master), now, 0.01);
      stopping = setTimeout(() => {
        if (state.playing) return;
        desk.master.gain.setTargetAtTime(0, desk.ctx.currentTime, 0.05);
        stopping = setTimeout(() => { if (!state.playing) desk.ctx.suspend(); }, 300);
      }, (awakeUntil - now) * 1000);
    }
    window.Ticker?.wake();
    return state.playing ? next : now + 0.05;
  }

  const buf = new Float32Array(1024);
  const peakOf = (analyser) => {
    analyser.getFloatTimeDomainData(buf);
    let p = 0;
    for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; }
    return toDb(p);
  };
  let bins = null;

  window.Player = {
    ROLES, BPM, STEP, state, toGain, toDb,
    on: (cb) => bell.addEventListener('change', (e) => cb(e.detail)),
    play, pause,
    toggle: () => (state.playing ? pause() : play()),
    get running() { return !!desk && desk.ctx.state === 'running'; },
    get position() { return step; },
    setGain(r, db) { state.gain[r] = db; applyStrip(r); changed('gain:' + r); },
    setMute(r, on) { state.mute[r] = on; applyStrip(r); changed('mute:' + r); },
    setSolo(r) { state.solo = r; if (desk) applyAll(); changed('solo'); },
    setMaster(db) {
      state.master = db;
      if (desk && state.playing) desk.master.gain.setTargetAtTime(toGain(db), desk.ctx.currentTime, 0.015);
      changed('master');
    },
    // niveau crête d'une piste ou du Master, en dB
    level: (r) => (desk ? peakOf(desk.strips[r].meter) : -60),
    masterLevels: () => (desk ? desk.meters.map(peakOf) : [-60, -60]),
    // spectre du Master réparti sur n colonnes, 0..1, des graves aux aigus
    spectrum(n, out) {
      if (!desk) return out.fill(0);
      const a = desk.spectrum, count = a.frequencyBinCount, width = desk.ctx.sampleRate / a.fftSize;
      if (!bins) bins = new Float32Array(count);
      a.getFloatFrequencyData(bins);
      const F0 = 42, F1 = 13500, ratio = (F1 / F0) ** (1 / n);
      for (let i = 0; i < n; i++) {
        const f = F0 * ratio ** i, x0 = f / width, x1 = Math.min(count - 1, (f * ratio) / width);
        let db;
        if (x1 - x0 < 1) { const k = Math.floor(x0), m = x0 - k; db = bins[k] * (1 - m) + bins[k + 1] * m; }
        else { db = -200; for (let k = Math.floor(x0); k <= x1; k++) if (bins[k] > db) db = bins[k]; }
        const tilt = 4.2 * Math.log2(f / 1000);              // les aigus portent moins d'énergie : on compense
        out[i] = Math.max(0, Math.min(1, (db + tilt + 75.4) / 37.2));
      }
      return out;
    },
    // my_hunter : le tir, et deux notes de l'accord de ré mineur quand un avion tombe
    async laser(hit) {
      await wake(1);
      const t = desk.ctx.currentTime + 0.01;
      song.laser(t, 1.2);
      if (hit) { song.blip(t + STEP / 2, 86, 1.1, 0.09, 0); song.blip(t + STEP * 1.5, 93, 1.1, 0.14, 1); }
    },
    // jack qui s'enfonce dans sa prise
    async clunk() { await wake(0.6); song.clunk(desk.ctx.currentTime + 0.005, clip); },
    // notes : [{ delay (en pas), midi, velocity, side }]
    async phrase(notes, steps) {
      const t0 = await wake(steps * STEP + 1.4);
      window.Player.hush();
      phraseBus = desk.gain(1);
      phraseBus.connect(clip);
      const out = phraseBus;
      // programmé par petits paquets, comme le morceau
      const queue = notes.slice().sort((a, b) => a.delay - b.delay);
      const feed = () => {
        while (queue.length && t0 + queue[0].delay * STEP < desk.ctx.currentTime + 0.5) { const n = queue.shift(); song.pluck(t0 + n.delay * STEP, n.midi, n.velocity, n.side, out); }
        if (!queue.length) clearInterval(phraseTimer);
      };
      feed();
      phraseTimer = setInterval(feed, 150);
      return { start: t0, now: () => desk.ctx.currentTime };
    },
    hush() {
      clearInterval(phraseTimer);
      if (phraseBus) phraseBus.gain.setTargetAtTime(0, desk.ctx.currentTime, 0.04);
      phraseBus = null;
    },
    // Rendu hors-ligne, pour mesurer le mix sans haut-parleurs (voir README).
    async render(seconds, { solo = null, gains = {}, master = 0, from = 0 } = {}) {
      const off = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
      const d = createDesk(off), s = createSong(d);
      ROLES.forEach((r) => d.strips[r].level(solo && solo !== r ? 0 : toGain(gains[r] ?? 0)));
      d.master.gain.value = toGain(master);
      // programmé au fur et à mesure, comme en direct : sinon des milliers de notes futures ralentissent le rendu
      const chunk = (first) => { for (let i = first; i < first + 8 && i * STEP < seconds; i++) s.schedule(from + i, 0.05 + i * STEP); };
      for (let i = 8; i * STEP < seconds; i += 8) off.suspend(i * STEP).then(() => { chunk(i); off.resume(); });
      chunk(0);
      return off.startRendering();
    },
  };
})();
