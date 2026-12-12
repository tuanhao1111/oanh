/* =========================================================
   Tiny synthesized sound kit shared by both games (no audio files).
   Extra: hurt eat drink coin bell buzz splash rustle hiss thud sleep error
   window.SFX.play("pickup" | "stamp" | "jump" | "throw" | "monkey" | "steal" |
                   "correct" | "wrong" | "tick" | "win" | "click" | "combo" | "munch")
   window.SFX.ambience(true|false)   — soft surf + breeze loop (3D game)
   window.SFX.rain(0..1)             — rain loop level (3D game weather)
   window.SFX.music(mode)            — soft pentatonic background music: "day" | "dusk" | "night" | "radio" | null
   window.SFX.musicOn / setMusic(b)  — music toggle, remembered in localStorage
   window.SFX.muted / SFX.toggle()   — remembered in localStorage
   ========================================================= */
(function () {
  const KEY = "nt-games-muted";
  let ctx = null, master = null, amb = null, musicGain = null, sfxGain = null, ambGain = null;
  const VOL = { master: 1, music: 1, sfx: 1, amb: 1 };
  const SFX = {
    muted: localStorage.getItem(KEY) === "1",
    musicOn: localStorage.getItem("nt-games-music") !== "0",
    toggle() { this.setMuted(!this.muted); return this.muted; },
    setMuted(m) {
      this.muted = m;
      localStorage.setItem(KEY, m ? "1" : "0");
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.6 * VOL.master, ctx.currentTime, 0.05);
    },
  };
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = SFX.muted ? 0 : 0.6 * VOL.master;
      master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = VOL.sfx; sfxGain.connect(master);
      ambGain = ctx.createGain(); ambGain.gain.value = VOL.amb; ambGain.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = (SFX.musicOn ? 1 : 0) * VOL.music; musicGain.connect(master);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  // unlock on first user gesture
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, () => ensure(), { once: true, capture: true }));

  function tone(freq, dur, { type = "sine", vol = 0.25, at = 0, slide = 0, attack = 0.01, dest = null, vib = 0 } = {}) {
    const c = ensure(); if (!c) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = freq * vib; l.connect(lg).connect(o.frequency); l.start(t + dur * 0.3); l.stop(t + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(dur, { vol = 0.2, at = 0, freq = 1200, q = 0.8, type = "bandpass", slide = 1, dest = null } = {}) {
    const c = ensure(); if (!c) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + at;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (slide !== 1) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || sfxGain);
    s.start(t); s.stop(t + dur + 0.05);
  }

  const SOUNDS = {
    click: () => tone(660, 0.06, { type: "triangle", vol: 0.12 }),
    tick: () => tone(1200, 0.04, { type: "square", vol: 0.05 }),
    pickup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: "triangle", vol: 0.18, at: i * 0.06 })),
    stamp: () => { noise(0.12, { vol: 0.5, freq: 300, type: "lowpass" }); tone(110, 0.2, { type: "sine", vol: 0.4, slide: 0.5 }); },
    jump: () => tone(300, 0.18, { type: "triangle", vol: 0.14, slide: 2.2 }),
    land: () => noise(0.08, { vol: 0.12, freq: 500, type: "lowpass" }),
    throw: () => noise(0.25, { vol: 0.18, freq: 800, slide: 3 }),
    munch: () => [0, 0.12, 0.24].forEach((at) => noise(0.07, { vol: 0.2, freq: 1800, at })),
    monkey: () => [0, 0.09, 0.18].forEach((at, i) => tone(900 + i * 180, 0.08, { type: "sawtooth", vol: 0.07, at, slide: 1.5 })),
    steal: () => { tone(400, 0.35, { type: "sawtooth", vol: 0.12, slide: 0.4 }); SOUNDS.monkey(); },
    correct: () => { tone(784, 0.14, { type: "triangle", vol: 0.2 }); tone(1175, 0.22, { type: "triangle", vol: 0.2, at: 0.09 }); },
    wrong: () => { tone(220, 0.25, { type: "square", vol: 0.08 }); tone(185, 0.3, { type: "square", vol: 0.08, at: 0.12 }); },
    combo: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.12, { type: "square", vol: 0.06, at: i * 0.05 })),
    hurt: () => { noise(0.18, { vol: 0.35, freq: 600, type: "lowpass" }); tone(180, 0.25, { type: "sawtooth", vol: 0.12, slide: 0.6 }); },
    eat: () => [0, 0.16, 0.32, 0.5].forEach((at) => noise(0.06, { vol: 0.16, freq: 1500, at })),
    drink: () => [0, 0.22, 0.44].forEach((at, i) => tone(320 + i * 40, 0.12, { type: "sine", vol: 0.12, at, slide: 1.6 })),
    coin: () => { tone(1320, 0.08, { type: "square", vol: 0.06 }); tone(1760, 0.18, { type: "square", vol: 0.06, at: 0.07 }); },
    bell: () => { [1, 2.76, 5.4].forEach((m, i) => tone(196 * m, 2.6 - i * 0.6, { type: "sine", vol: 0.16 / (i + 1), attack: 0.005 })); },
    buzz: () => tone(220 + Math.random() * 40, 0.3, { type: "sawtooth", vol: 0.04 }),
    splash: () => noise(0.5, { vol: 0.3, freq: 900, slide: 0.4 }),
    rustle: () => [0, 0.1, 0.22].forEach((at) => noise(0.09, { vol: 0.12, freq: 3200, at, q: 0.5 })),
    warn: () => { tone(988, 0.09, { type: "triangle", vol: 0.09 }); tone(740, 0.14, { type: "triangle", vol: 0.09, at: 0.12 }); },
    hiss: () => noise(0.6, { vol: 0.14, freq: 5000, type: "highpass" }),
    thud: () => { tone(90, 0.25, { vol: 0.4, slide: 0.5 }); noise(0.12, { vol: 0.3, freq: 300, type: "lowpass" }); },
    sleep: () => [523, 440, 392, 330].forEach((f, i) => tone(f, 0.4, { type: "sine", vol: 0.12, at: i * 0.25 })),
    error: () => tone(160, 0.2, { type: "square", vol: 0.06 }),
    heart: () => { tone(62, 0.16, { vol: 0.5, slide: 0.7 }); tone(58, 0.18, { vol: 0.38, slide: 0.7, at: 0.2 }); },
    growl: () => { noise(0.9, { vol: 0.16, freq: 140, type: "lowpass", slide: 1.8 }); tone(70, 0.8, { type: "sawtooth", vol: 0.03, slide: 1.4 }); },
    pant: () => [0, 0.45].forEach((at) => noise(0.32, { vol: 0.09, freq: 1400, at, q: 0.6 })),
    thunder: () => { noise(2.6, { vol: 0.55, freq: 240, type: "lowpass", slide: 0.4 }); noise(0.4, { vol: 0.35, freq: 900, type: "lowpass" }); },
    gulp: () => tone(260, 0.12, { vol: 0.12, slide: 1.8 }),
    bubble: () => [0, 0.08, 0.15].forEach((at, i) => tone(500 + i * 220, 0.07, { vol: 0.06, at, slide: 1.7 })),
    badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.35, { type: "triangle", vol: 0.14, at: i * 0.09 })),
    cable: () => { tone(110, 1.2, { type: "sawtooth", vol: 0.03, slide: 1.1 }); noise(0.6, { vol: 0.08, freq: 600 }); },
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, { type: "triangle", vol: 0.18, at: i * 0.11 })),
  };
  SFX.play = (name) => { try { SOUNDS[name] && SOUNDS[name](); } catch (e) { /* audio is optional */ } };
  /* knocks for loose street things, by material; v = 0..1 loudness (impact speed and distance) */
  const r = (a, b) => a + Math.random() * (b - a);
  const KNOCK = {
    plastic: (v) => { tone(r(480, 620), 0.07, { type: "triangle", vol: 0.16 * v, slide: 0.7 }); noise(0.05, { vol: 0.12 * v, freq: 2600, q: 1.2 }); },
    wood: (v) => { tone(r(150, 190), 0.13, { vol: 0.3 * v, slide: 0.6 }); noise(0.09, { vol: 0.22 * v, freq: r(800, 1100), q: 1.5 }); },
    metal: (v) => { const f = r(380, 440); [1, 2.71, 4.4].forEach((m, i) => tone(f * m, 0.7 - i * 0.18, { type: "sine", vol: (0.09 / (i + 1)) * v, attack: 0.002 })); noise(0.04, { vol: 0.2 * v, freq: 4200, q: 0.8 }); },
    clay: (v) => { tone(r(260, 320), 0.1, { vol: 0.22 * v, slide: 0.8 }); noise(0.08, { vol: 0.18 * v, freq: 1500, q: 1.4 }); },
    styro: (v) => { noise(0.07, { vol: 0.16 * v, freq: 3200, q: 3 }); tone(r(680, 760), 0.05, { type: "triangle", vol: 0.05 * v }); },
    sack: (v) => { noise(0.16, { vol: 0.32 * v, freq: 220, type: "lowpass" }); tone(70, 0.14, { vol: 0.2 * v, slide: 0.7 }); },
    clayBreak: (v) => { noise(0.45, { vol: 0.4 * v, freq: 3800, type: "highpass" }); for (let i = 0; i < 6; i++) tone(r(1800, 3600), 0.05, { type: "triangle", vol: 0.06 * v, at: r(0.02, 0.3) }); noise(0.3, { vol: 0.15 * v, freq: 700, at: 0.05 }); },
    woodBreak: (v) => { noise(0.12, { vol: 0.45 * v, freq: 1300, q: 1 }); tone(120, 0.2, { vol: 0.3 * v, slide: 0.5 }); for (let i = 0; i < 4; i++) noise(0.04, { vol: 0.2 * v, freq: r(1500, 2600), at: r(0.04, 0.25), q: 2 }); },
    styroBreak: (v) => { for (let i = 0; i < 5; i++) noise(0.06, { vol: 0.2 * v, freq: r(2500, 4000), q: 4, at: i * 0.04 }); },
    horn: (v) => { tone(415, 0.32, { type: "square", vol: 0.045 * v }); tone(523, 0.32, { type: "square", vol: 0.035 * v }); },
  };
  SFX.knock = (m, v = 1) => { try { if (KNOCK[m] && v > 0.02) KNOCK[m](Math.min(1, v)); } catch (e) { /* optional */ } };

  let amb_g = null;
  // Surf ambience: filtered noise whose volume rolls like waves
  SFX.ambience = (on) => {
    const c = ensure(); if (!c) return;
    if (on && !amb) {
      const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 700;
      const g = c.createGain(); g.gain.value = 0.12;
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.12; lg.gain.value = 0.08;
      lfo.connect(lg).connect(g.gain);
      s.connect(f).connect(g).connect(ambGain);
      s.start(); lfo.start();
      amb_g = g;
      amb = { s, lfo };
    } else if (!on && amb) {
      amb.s.stop(); amb.lfo.stop(); amb = null;
    }
  };
  // Rain: a looped band of hiss whose gain follows the weather level
  let rain = null;
  SFX.rain = (lvl) => {
    const c = ensure(); if (!c) return;
    if (!rain && lvl > 0.01) {
      const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.004 ? 3 : 0.5);
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2600; f.Q.value = 0.4;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(f).connect(g).connect(ambGain); s.start();
      rain = { s, g };
    }
    if (rain) rain.g.gain.setTargetAtTime(Math.min(1, lvl) * 0.32, c.currentTime, 0.6);
  };

  // Background music: đàn tranh-like plucks on the Vietnamese 5-note scale (hò xự xang xê cống)
  const PENTA = [261.6, 293.7, 349.2, 392, 440];
  const MODES = {
    day: { step: 0.42, rest: 0.35, oct: [1, 2], vol: 0.07, drone: 130.8 },
    dusk: { step: 0.6, rest: 0.45, oct: [0.5, 1, 2], vol: 0.06, drone: 98 },
    night: { step: 0.85, rest: 0.55, oct: [0.5, 1], vol: 0.05, drone: 87.3 },
    radio: { step: 0.3, rest: 0.2, oct: [1, 2], vol: 0.1, drone: 130.8 },
    temple: { step: 1.1, rest: 0.6, oct: [0.5, 1], vol: 0.05, drone: 65.4, bell: true },
    sea: { step: 0.5, rest: 0.5, oct: [1, 2, 4], vol: 0.045, drone: 110 },
  };
  let mode = null, timer = 0, idx = 2, beat = 0;
  function step() {
    const m = MODES[mode]; if (!m || !ctx) return;
    beat++;
    if (beat % 8 === 1) tone(m.drone, m.step * 7, { type: "sine", vol: m.vol * 0.5, dest: mfade, attack: 0.3 });
    if (m.bell && beat % 16 === 5) bell(0.05, mfade);
    if (Math.random() > m.rest) {
      idx = Math.max(0, Math.min(9, idx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      const o = m.oct[Math.floor(idx / 5) % m.oct.length] || 1, f = PENTA[idx % 5] * o;
      tone(f, m.step * 3.2, { type: "triangle", vol: m.vol, dest: mfade, attack: 0.005, vib: 0.006 });
      tone(f * 2, m.step * 1.2, { type: "sine", vol: m.vol * 0.25, dest: mfade, attack: 0.005 });
      if (mode === "radio" && beat % 2 === 0) tone(PENTA[(idx + 2) % 5] / 2, m.step * 0.9, { type: "triangle", vol: m.vol * 0.5, dest: mfade });
    }
  }
  let mfade = null;
  // crossfade: dip the music, swap the pattern, swell back in
  SFX.music = (m) => {
    const c = ensure(); if (!c) return;
    if (m === mode) return;
    if (!mfade) { mfade = c.createGain(); mfade.connect(musicGain); }
    const T = c.currentTime;
    mfade.gain.cancelScheduledValues(T); mfade.gain.setTargetAtTime(0, T, 0.5);
    mode = m; clearInterval(timer);
    setTimeout(() => {
      if (mode !== m) return;
      if (m && MODES[m]) { timer = setInterval(step, MODES[m].step * 1000); mfade.gain.setTargetAtTime(1, c.currentTime, 1.2); }
    }, 1400);
  };
  SFX.musicMode = () => mode;

  /* ---------- fight music: drums + bass + đàn bầu-like lead on a minor pentatonic, scheduled ahead ----------
     SFX.fightMusic(true|false), SFX.fightLevel(0..1) speeds it up and adds toms */
  const FPENTA = [110, 130.8, 146.8, 164.8, 196];
  const BASS = [0, 0, 3, 0, 4, 3, 2, 1, 0, 0, 3, 0, 4, 4, 3, 2];
  let fm = null;
  function fmStep(st, at) {
    const D = fm.gain, i = st % 16, bar = Math.floor(st / 16), lv = fm.level;
    if (i % 8 === 0 || i === 6 || (lv > 0.6 && i === 11)) tone(58, 0.28, { vol: 0.5, at, slide: 0.45, dest: D });               // kick
    if (i % 8 === 4) { noise(0.16, { vol: 0.32, at, freq: 1900, q: 0.7, dest: D }); tone(190, 0.1, { type: "triangle", vol: 0.1, at, slide: 0.7, dest: D }); }   // snare
    if (i % 2 === 0) noise(0.04, { vol: i % 4 === 2 ? 0.09 : 0.05, at, freq: 7500, type: "highpass", dest: D });            // hat
    if (i % 2 === 0) tone(FPENTA[BASS[i]] / 2, 0.22, { type: "sawtooth", vol: 0.07, at, attack: 0.005, dest: D });              // bass
    if (lv > 0.5 && (i === 12 || i === 14 || (lv > 0.8 && i === 15))) tone(i === 12 ? 150 : 120, 0.3, { vol: 0.22, at, slide: 0.6, dest: D });   // toms
    if (bar % 2 === 1 && (i === 0 || i === 3 || i === 6 || i === 10)) {                                                       // lead phrase
      fm.li = Math.max(0, Math.min(9, fm.li + [-2, -1, 1, 2, 1][Math.floor(Math.random() * 5)]));
      const f = FPENTA[fm.li % 5] * (fm.li >= 5 ? 4 : 2);
      tone(f, 0.5, { type: "triangle", vol: 0.06, at, attack: 0.01, vib: 0.012, dest: D });
    }
    if (i === 0 && bar % 4 === 0) noise(1.2, { vol: 0.08, at, freq: 5000, type: "highpass", dest: D });                      // cymbal
  }
  SFX.fightMusic = (on) => {
    const c = ensure(); if (!c) return;
    if (on && !fm) {
      const g = c.createGain(); g.gain.value = 0; g.connect(musicGain); g.gain.setTargetAtTime(0.9, c.currentTime, 0.4);
      fm = { gain: g, st: 0, next: c.currentTime + 0.1, level: 0.3, li: 2 };
      fm.timer = setInterval(() => {
        if (!fm) return;
        const now = c.currentTime, step = 60 / (118 + fm.level * 30) / 4;
        if (fm.next < now) fm.next = now + 0.02;   // tab was asleep: don't play a burst of late notes
        while (fm.next < now + 0.18) { fmStep(fm.st++, fm.next - now); fm.next += step; }
      }, 60);
    } else if (!on && fm) {
      const f = fm; fm = null; clearInterval(f.timer);
      f.gain.gain.setTargetAtTime(0, c.currentTime, 0.3); setTimeout(() => f.gain.disconnect(), 1500);
    }
  };
  SFX.fightLevel = (v) => { if (fm) fm.level = Math.max(0, Math.min(1, v)); };

  /* ---------- crowd: a murmur bed that swells with SFX.crowd(level), plus cheers and gasps ---------- */
  let crowd = null;
  SFX.crowd = (lvl) => {
    const c = ensure(); if (!c) return;
    if (!crowd && lvl > 0) {
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let b = 0; for (let i = 0; i < len; i++) { b = b * 0.96 + (Math.random() * 2 - 1) * 0.3; d[i] = b * (0.6 + 0.4 * Math.sin(i / c.sampleRate * 7.3) * Math.sin(i / c.sampleRate * 2.1)); }
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 700; f.Q.value = 0.5;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(f).connect(g).connect(sfxGain); s.start();
      crowd = { s, g, f };
    }
    if (crowd) { crowd.g.gain.setTargetAtTime(Math.min(1, lvl) * 0.5, c.currentTime, 0.25); crowd.f.frequency.setTargetAtTime(600 + lvl * 700, c.currentTime, 0.3); }
  };
  SOUNDS.cheer = () => { noise(1.4, { vol: 0.32, freq: 900, q: 0.4, slide: 1.5 }); noise(1.1, { vol: 0.16, freq: 2400, q: 0.6, at: 0.1 });
    [0, 0.25, 0.5].forEach((at) => noise(0.12, { vol: 0.12, freq: 3000, at: at + 0.3, q: 1.5 })); };
  SOUNDS.ooh = () => { noise(0.9, { vol: 0.24, freq: 520, q: 1.2, slide: 0.7 }); tone(220, 0.8, { type: "sine", vol: 0.04, slide: 0.8 }); };
  SOUNDS.whoosh = () => noise(0.16, { vol: 0.16, freq: 1400, q: 0.9, slide: 2.4 });
  SOUNDS.smack = () => { noise(0.07, { vol: 0.45, freq: 2200, q: 0.6 }); tone(140, 0.12, { vol: 0.3, slide: 0.5 }); };
  SOUNDS.vs = () => { tone(55, 1.2, { vol: 0.5, slide: 0.5 }); noise(1.4, { vol: 0.3, freq: 300, type: "lowpass", slide: 3 }); [0, 0.12].forEach((at) => tone(880, 0.25, { type: "square", vol: 0.05, at })); };

  /* ---------- temple bell: inharmonic partials with a long ring ---------- */
  function bell(vol = 0.2, dest = null) {
    [[1, 1], [2.76, 0.5], [5.4, 0.25], [0.5, 0.6], [8.9, 0.1]].forEach(([r, a]) =>
      tone(196 * r, 4.5 / Math.sqrt(r), { type: "sine", vol: vol * a, dest: dest || ambGain, attack: 0.004 }));
  }
  SFX.bell = (vol) => { if (ensure()) bell(vol); };
  /* ---------- crickets: a triplet of tiny high chirps ---------- */
  SFX.chirp = (vol = 0.05) => {
    if (!ensure()) return;
    const f = 4300 + Math.random() * 700;
    for (let i = 0; i < 3; i++) tone(f, 0.035, { type: "sine", vol, dest: ambGain, at: i * 0.07, attack: 0.003 });
  };
  /* ---------- footsteps by surface ---------- */
  SFX.step = (surf, v = 1) => {
    if (!ensure()) return;
    const r = 0.85 + Math.random() * 0.3;
    if (surf === "sand") noise(0.11, { vol: 0.09 * v, freq: 700 * r, q: 0.6, type: "lowpass", slide: 0.6 });
    else if (surf === "grass") { noise(0.07, { vol: 0.07 * v, freq: 3200 * r, q: 0.7 }); noise(0.05, { vol: 0.04 * v, freq: 5200 * r, q: 1, at: 0.03 }); }
    else if (surf === "wood") { tone(150 * r, 0.09, { type: "triangle", vol: 0.12 * v, attack: 0.002 }); noise(0.04, { vol: 0.05 * v, freq: 1500, q: 1.2 }); }
    else if (surf === "stone") { noise(0.035, { vol: 0.09 * v, freq: 2600 * r, q: 1.5, type: "highpass" }); tone(90 * r, 0.05, { type: "sine", vol: 0.08 * v }); }
    else if (surf === "dirt") noise(0.08, { vol: 0.08 * v, freq: 1100 * r, q: 0.8, slide: 0.7 });
    else if (surf === "water") { noise(0.22, { vol: 0.11 * v, freq: 900 * r, q: 0.9, slide: 1.8 }); noise(0.12, { vol: 0.05 * v, freq: 2600, q: 1, at: 0.05 }); }
  };
  /* ---------- looping ambience beds: cicadas, forest wind, market chatter ---------- */
  const beds = {};
  function makeBuf(c, sec, fn) {
    const len = c.sampleRate * sec, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = fn(i, len);
    return b;
  }
  function makeBed(name) {
    const c = ctx, out = c.createGain(); out.gain.value = 0; out.connect(ambGain);
    const nodes = [];
    if (name === "cicada") {
      const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = 4400;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 4800; bp.Q.value = 3;
      const am = c.createGain(); am.gain.value = 0.5;
      const lfo = c.createOscillator(); lfo.frequency.value = 42; const lg = c.createGain(); lg.gain.value = 0.5;
      lfo.connect(lg).connect(am.gain);
      const swell = c.createOscillator(); swell.frequency.value = 0.09; const sg = c.createGain(); sg.gain.value = 0.35;
      const sw = c.createGain(); sw.gain.value = 0.65; swell.connect(sg).connect(sw.gain);
      o.connect(bp).connect(am).connect(sw).connect(out);
      [o, lfo, swell].forEach((n) => n.start()); nodes.push(o, lfo, swell);
    } else if (name === "wind") {
      const s = c.createBufferSource(); s.buffer = makeBuf(c, 4, () => Math.random() * 2 - 1); s.loop = true;
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.7;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 260;
      lfo.connect(lg).connect(lp.frequency);
      s.connect(lp).connect(out); s.start(); lfo.start(); nodes.push(s, lfo);
    } else if (name === "chatter") {
      // many overlapping "voices": noise through moving formant filters, with a slow random envelope
      const s = c.createBufferSource();
      let env = 0;
      s.buffer = makeBuf(c, 6, (i, len) => { if (i % 2400 === 0) env = Math.random() < 0.55 ? Math.random() : env * 0.4; return (Math.random() * 2 - 1) * env; });
      s.loop = true;
      const f1 = c.createBiquadFilter(); f1.type = "bandpass"; f1.frequency.value = 600; f1.Q.value = 2.5;
      const f2 = c.createBiquadFilter(); f2.type = "bandpass"; f2.frequency.value = 1500; f2.Q.value = 3;
      const lfo = c.createOscillator(); lfo.frequency.value = 2.7; const lg = c.createGain(); lg.gain.value = 220;
      lfo.connect(lg).connect(f1.frequency);
      const mixG = c.createGain(); mixG.gain.value = 1.6;
      s.connect(f1).connect(mixG); s.connect(f2).connect(mixG); mixG.connect(out);
      s.start(); lfo.start(); nodes.push(s, lfo);
    }
    return { out, nodes };
  }
  /** SFX.beds({ cicada, wind, chatter }) — target levels 0..1, eased */
  SFX.beds = (lv) => {
    const c = ensure(); if (!c) return;
    const MAX = { cicada: 0.035, wind: 0.22, chatter: 0.12 };
    for (const k in lv) {
      if (!beds[k] && lv[k] > 0.01) beds[k] = makeBed(k);
      if (beds[k]) beds[k].out.gain.setTargetAtTime(Math.min(1, lv[k]) * MAX[k], c.currentTime, 1.2);
    }
  };
  SFX.setMusic = (on) => {
    SFX.musicOn = on; localStorage.setItem("nt-games-music", on ? "1" : "0");
    if (musicGain && ctx) musicGain.gain.setTargetAtTime((on ? 1 : 0) * VOL.music, ctx.currentTime, 0.2);
  };
  /** setVol({ master, music, sfx, amb }) — each 0..1 */
  SFX.setVol = (v) => {
    Object.assign(VOL, v);
    if (!ctx) return;
    const T = ctx.currentTime;
    master.gain.setTargetAtTime(SFX.muted ? 0 : 0.6 * VOL.master, T, 0.05);
    sfxGain.gain.setTargetAtTime(VOL.sfx, T, 0.05); ambGain.gain.setTargetAtTime(VOL.amb, T, 0.05);
    musicGain.gain.setTargetAtTime((SFX.musicOn ? 1 : 0) * VOL.music, T, 0.05);
  };
  SFX.surf = (lvl) => { if (amb_g && ctx) amb_g.gain.setTargetAtTime(0.04 + lvl * 0.16, ctx.currentTime, 0.8); };
  SFX._ctx = () => ensure();
  SFX._out = () => ({ sfx: sfxGain, amb: ambGain, music: musicGain, tone, noise });
  window.SFX = SFX;
})();
