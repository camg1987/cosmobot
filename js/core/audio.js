"use strict";
/* Audio procedural: SFX y música */

/* =======================================================================
   2. SISTEMA DE AUDIO PROCEDURAL (SFX + 3 Temas Musicales Distintos)
   ======================================================================= */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.unlocked = false;
    // Volúmenes de Ajustes (0..1): multiplican la mezcla base de cada bus
    this.vol = { master: 0.85, music: 0.7, sfx: 0.85 };
    this.backgrounded = false; // app en segundo plano: el contexto queda suspendido

    this.hoverOsc = null;
    this.hoverGain = null;
    this.hoverActive = false;

    this.musicTimer = null;
    this.nextNoteTime = 0;
    this.stepIndex = 0;
    this.stepDuration = 0.125;
    this.currentMood = "orbital"; // "orbital" | "cyber" | "gardens"
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterLevel();
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxLevel();
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicLevel();
      this.musicGain.connect(this.masterGain);
    }

    if (this.ctx && this.ctx.state === "suspended" && !this.backgrounded) {
      const resumePromise = this.ctx.resume();
      if (resumePromise && typeof resumePromise.catch === "function") {
        resumePromise.catch(() => {});
      }
    }

    if (this.ctx && !this.unlocked) {
      this.unlocked = true;
      this.startMusicLoop();
    }
  }

  /* Niveles de cada bus: mezcla base × volumen de Ajustes (0 si está apagado) */
  masterLevel() {
    return 0.72 * this.vol.master;
  }

  sfxLevel() {
    return this.sfxEnabled ? 0.55 * this.vol.sfx : 0;
  }

  musicLevel() {
    return this.musicEnabled ? 0.24 * this.vol.music : 0;
  }

  /* Ajustes → audio (volúmenes 0..1) */
  applyVolumes(settings) {
    if (!settings) return;
    this.vol.master = settings.masterVol;
    this.vol.music = settings.musicVol;
    this.vol.sfx = settings.sfxVol;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterLevel(), t, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxLevel(), t, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicLevel(), t, 0.03);
  }

  /* App en segundo plano (Android): suspende el audio para no gastar batería ni sonar oculto */
  suspendForBackground() {
    this.backgrounded = true;
    this.setHoverActive(false);
    if (this.ctx && this.ctx.state === "running") this.ctx.suspend().catch(() => {});
  }

  resumeFromBackground() {
    this.backgrounded = false;
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().then(() => {
        // El secuenciador no debe intentar recuperar las notas "perdidas" mientras estuvo parado
        this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.05);
      }).catch(() => {});
    }
  }

  setMood(mood) {
    this.currentMood = mood || "orbital";
    // Cada nivel tiene su propio tempo y personalidad musical
    if (this.currentMood === "cyber") {
      this.stepDuration = 0.112; // ~134 BPM rápido electrónico
    } else if (this.currentMood === "gardens") {
      this.stepDuration = 0.136; // ~110 BPM atmosférico cristalino
    } else if (this.currentMood === "foundry") {
      this.stepDuration = 0.118; // ~127 BPM industrial intenso
    } else if (this.currentMood === "tower") {
      this.stepDuration = 0.108; // ~139 BPM — urgente, ascendente, electrónico
    } else if (this.currentMood === "ship") {
      this.stepDuration = 0.104; // ~144 BPM — autopista a toda velocidad
    } else if (this.currentMood === "magnet") {
      this.stepDuration = 0.13;  // ~115 BPM — pulso magnético grave
    } else if (this.currentMood === "beat") {
      this.stepDuration = 0.125; // 120 BPM EXACTOS — la Fábrica de Ritmo se sincroniza con esto
    } else if (this.currentMood === "train") {
      this.stepDuration = 0.098; // ~153 BPM — persecución
    } else if (this.currentMood === "mirror") {
      this.stepDuration = 0.12;  // 125 BPM — chiptune / HD según la dimensión
    } else if (this.currentMood === "neotokyo") {
      this.stepDuration = 0.117; // ~128 BPM — lluvia de neón (escala Yo)
    } else if (this.currentMood === "shinkansen") {
      this.stepDuration = 0.094; // ~160 BPM — tren bala
    } else if (this.currentMood === "credits") {
      this.stepDuration = 0.135; // ~111 BPM — balada de créditos
      this.creditsBar = 3; // la primera vuelta pasa a 0 (Do)
    } else if (this.currentMood === "overlord") {
      this.stepDuration = 0.11;  // ~136 BPM — jefe final
    } else {
      this.stepDuration = 0.125; // ~120 BPM orbital luminoso
    }
    this.stepIndex = 0;
    // Origen del compás: el paso 0 del nuevo tema suena exactamente en nextNoteTime
    this.beatOrigin = this.ctx ? Math.max(this.nextNoteTime, this.ctx.currentTime) : null;
  }

  /* Reloj musical en "beats" (negras) desde el inicio del tema actual, o null si no hay audio activo */
  getMusicBeat() {
    if (!this.ctx || this.ctx.state !== "running" || this.beatOrigin == null || !this.musicTimer) return null;
    return (this.ctx.currentTime - this.beatOrigin) / (this.stepDuration * 4);
  }

  // --- SFX genéricos reutilizables para la expansión (Sectores 6-10) ---
  playTone(freq, dur = 0.12, type = "sine", vol = 0.18, slideTo = null, delay = 0) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playNoiseBurst(dur = 0.25, vol = 0.22, freq = 700) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const size = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  /* ===================== SINTETIZADOR CON ENVOLVENTES ADSR =====================
     Todo el sonido es sintetizado (sin archivos). Ataque → Decaimiento → Sostenido → Relajación
     sobre la ganancia, con el reloj de alta precisión AudioContext.currentTime. */

  // Aplica una envolvente ADSR a un AudioParam de ganancia. Devuelve el instante final.
  applyADSR(param, t, env) {
    const a = env.a || 0.005;
    const d = env.d || 0.05;
    const s = env.s == null ? 0.5 : env.s;
    const hold = env.hold || 0;
    const r = env.r || 0.08;
    const peak = env.peak || 0.2;
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + a);
    param.exponentialRampToValueAtTime(Math.max(0.0001, peak * s), t + a + d);
    param.setValueAtTime(Math.max(0.0001, peak * s), t + a + d + hold);
    param.exponentialRampToValueAtTime(0.0001, t + a + d + hold + r);
    return t + a + d + hold + r;
  }

  // Voz de oscilador con ADSR, barrido de tono opcional y filtro opcional
  synthVoice(opts) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime + (opts.delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type || "square";
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + (opts.sweep || 0.12));
    }
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
    let node = osc;
    if (opts.filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = opts.filter.type || "lowpass";
      f.frequency.setValueAtTime(opts.filter.freq, t);
      if (opts.filter.freqEnd) f.frequency.exponentialRampToValueAtTime(opts.filter.freqEnd, t + (opts.sweep || 0.12));
      f.Q.value = opts.filter.q || 0.8;
      node.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(this.sfxGain);
    const end = this.applyADSR(gain.gain, t, opts.env || {});
    osc.start(t);
    osc.stop(end + 0.02);
  }

  // Buffer de ruido blanco reutilizable (se crea una sola vez)
  getNoiseBuffer() {
    if (!this.noiseBuffer) {
      const size = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  // Ruido blanco filtrado con ADSR (explosiones, golpes, estática)
  synthNoise(opts) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime + (opts.delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = opts.filterType || "lowpass";
    f.frequency.setValueAtTime(opts.freq || 1200, t);
    if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + (opts.sweep || 0.3));
    f.Q.value = opts.q || 0.7;
    const gain = this.ctx.createGain();
    src.connect(f);
    f.connect(gain);
    gain.connect(this.sfxGain);
    const end = this.applyADSR(gain.gain, t, opts.env || {});
    src.start(t, Math.random() * 0.4);
    src.stop(end + 0.02);
  }

  // Recogida de coleccionables: escala pentatónica ascendente mientras encadenas recogidas
  /* Campana FM / cristal: portadora senoidal modulada por otra senoidal en relación inarmónica
     (3.5:1) cuyo índice cae muy rápido, más un armónico agudo que se apaga en ~80 ms. */
  fmBell(freq, opts = {}) {
    if (!this.sfxEnabled || !this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + (opts.delay || 0);
    const peak = opts.peak || 0.14;
    const decay = opts.decay || 0.45;
    const car = c.createOscillator();
    const mod = c.createOscillator();
    const modGain = c.createGain();
    const out = c.createGain();
    car.type = "sine";
    mod.type = "sine";
    car.frequency.setValueAtTime(freq, t);
    mod.frequency.setValueAtTime(freq * (opts.ratio || 3.5), t);
    modGain.gain.setValueAtTime(freq * (opts.index || 2.2), t);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.05, t + decay * 0.5);
    mod.connect(modGain);
    modGain.connect(car.frequency);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    car.connect(out);
    out.connect(this.sfxGain);
    car.start(t);
    mod.start(t);
    car.stop(t + decay + 0.05);
    mod.stop(t + decay + 0.05);
    // Destello agudo (armónico 4) con caída rápida
    this.synthVoice({ type: "sine", freq: freq * 4, delay: opts.delay || 0, env: { a: 0.001, d: 0.05, s: 0.01, r: 0.03, peak: peak * 0.35 } });
  }

  /* Holo-Bandera: arpegio de campanas FM en escala Yo + "koto" sintético (pulsación de sierra
     filtrada) + soplo de shakuhachi (ruido paso banda que sube). ~0.7 s, no bloquea el audio. */
  playCheckpoint() {
    if (!this.ctx) return;
    const steps = [0, 2, 3, 5, 7, 8];
    steps.forEach((s, i) => this.fmBell(this.yoFreq(s, 293.66 * 2), { delay: i * 0.06, peak: 0.1, decay: 0.5, ratio: 3.5, index: 1.8 }));
    // Koto: dos cuerdas pulsadas en quinta (Re + La graves)
    this.synthVoice({ type: "sawtooth", freq: 293.66, filter: { freq: 2200, freqEnd: 500 }, sweep: 0.3, env: { a: 0.002, d: 0.18, s: 0.05, r: 0.25, peak: 0.12 } });
    this.synthVoice({ type: "sawtooth", freq: 440, delay: 0.09, filter: { freq: 2400, freqEnd: 600 }, sweep: 0.3, env: { a: 0.002, d: 0.16, s: 0.05, r: 0.22, peak: 0.09 } });
    this.synthNoise({ freq: 700, freqEnd: 2200, sweep: 0.45, q: 6, filterType: "bandpass", delay: 0.05, env: { a: 0.06, d: 0.2, s: 0.2, r: 0.25, peak: 0.06 } });
  }

  /* Cambio de fase de jefe: gong grave + campana aguda */
  playBossPhase() {
    if (!this.ctx) return;
    this.synthVoice({ type: "sine", freq: 98, freqEnd: 82, sweep: 1.1, env: { a: 0.004, d: 0.5, s: 0.25, r: 0.8, peak: 0.3 } });
    this.fmBell(196, { peak: 0.14, decay: 1.2, ratio: 2.76, index: 3 });
    this.fmBell(this.yoFreq(7), { delay: 0.12, peak: 0.1, decay: 0.6 });
  }

  /* Escala Yo japonesa (pentatónica sin semitonos: Re Mi Sol La Si) */
  yoFreq(step, base = 587.33) {
    const YO = [0, 2, 5, 7, 9];
    const semis = YO[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5);
    return base * Math.pow(2, semis / 12);
  }

  // Recogida de ítems: cada pieza seguida sube un grado de la escala Yo (campana de cristal)
  playPentatonicPickup() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!this.pickupChain || now - this.pickupChain.time > 0.9) this.pickupChain = { step: 0, time: now };
    const step = this.pickupChain.step;
    this.pickupChain.step = Math.min(step + 1, 12);
    this.pickupChain.time = now;
    this.fmBell(this.yoFreq(step + 5), { peak: 0.11, decay: 0.32, index: 1.6 });
  }

  // Subida de rango de estilo: arpegio ascendente en escala Yo, más largo cuanto mejor el rango
  playComboRankUp(rankIndex) {
    if (!this.ctx) return;
    const notes = 3 + Math.min(3, rankIndex);
    for (let i = 0; i < notes; i++) {
      this.fmBell(this.yoFreq(5 + rankIndex * 2 + i), { delay: i * 0.045, peak: 0.1, decay: 0.38 });
    }
  }

  // Confirmación de golpe aéreo / salto perfecto: "chime" metálico limpio (dos campanas en quinta)
  playHitConfirm(perfect = false) {
    if (!this.ctx) return;
    const base = perfect ? this.yoFreq(10) : this.yoFreq(8);
    this.fmBell(base, { peak: 0.12, decay: 0.42, ratio: 5.4, index: 1.2 });
    this.fmBell(base * 1.5, { delay: 0.03, peak: 0.07, decay: 0.3, ratio: 5.4, index: 0.8 });
  }

  // Impacto pesado "DON": golpe grave tipo tambor (seno que cae) + ruido corto filtrado
  playImpactDon() {
    if (!this.ctx) return;
    this.synthVoice({ type: "sine", freq: 150, freqEnd: 48, sweep: 0.16, env: { a: 0.002, d: 0.1, s: 0.3, r: 0.12, peak: 0.3 } });
    this.synthNoise({ freq: 900, freqEnd: 200, sweep: 0.1, q: 0.7, filterType: "lowpass", env: { a: 0.001, d: 0.05, s: 0.1, r: 0.05, peak: 0.12 } });
  }

  // Reloj maestro de audio (segundos). Lo usa la Fábrica de Ritmo aunque la música esté apagada.
  audioTime() {
    return this.ctx && this.ctx.state === "running" ? this.ctx.currentTime : null;
  }

  playGravityFlip(dir) {
    this.playTone(dir > 0 ? 760 : 260, 0.18, "sawtooth", 0.13, dir > 0 ? 240 : 820);
    this.playTone(dir > 0 ? 1140 : 390, 0.12, "sine", 0.1, null, 0.03);
  }
  playDimensionSwitch(toRetro) {
    if (toRetro) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.playTone(f, 0.07, "square", 0.11, null, i * 0.035));
    } else {
      this.playTone(220, 0.32, "sine", 0.16, 1320);
      this.playTone(440, 0.28, "triangle", 0.08, 1760, 0.04);
    }
    this.playNoiseBurst(0.12, 0.08, 2400);
  }
  playBeatJudge(perfect) {
    if (perfect) this.playTone(1318.5, 0.08, "triangle", 0.12, 1760);
    else this.playTone(180, 0.07, "square", 0.06, 120);
  }
  playOverdrive() {
    [659.25, 880, 1174.66, 1567.98].forEach((f, i) => this.playTone(f, 0.12, "sawtooth", 0.09, null, i * 0.045));
  }
  playDash() {
    this.playTone(420, 0.12, "sawtooth", 0.12, 1250);
    this.playNoiseBurst(0.1, 0.06, 3200);
  }
  playShield() {
    this.playTone(300, 0.3, "sine", 0.18, 900);
    this.playTone(600, 0.25, "triangle", 0.08, 1500, 0.03);
  }
  playTurbo() {
    this.playTone(330, 0.35, "sawtooth", 0.12, 1320);
    this.playTone(660, 0.2, "sine", 0.1, 1760, 0.05);
  }
  playBounce() {
    this.playTone(180, 0.2, "triangle", 0.2, 720);
  }
  /* Motor de la CosmoPad aparcada en el Hub: ronroneo grave (strong = false) o acelerón
     cuando CosmoBot salta encima (strong = true). Diente de sierra con filtro que se abre
     + soplido de propulsor (ruido paso-banda). */
  playPadEngine(strong = false) {
    const base = strong ? 62 : 48;
    this.synthVoice({
      type: "sawtooth",
      freq: base,
      freqEnd: strong ? 196 : 70,
      sweep: strong ? 0.55 : 0.35,
      filter: { freq: 220, freqEnd: strong ? 1800 : 520, q: 4 },
      env: { a: 0.03, d: 0.15, s: 0.7, hold: strong ? 0.35 : 0.12, r: 0.3, peak: strong ? 0.16 : 0.07 }
    });
    this.synthVoice({
      type: "square",
      freq: base * 2.01,
      freqEnd: strong ? 392 : 140,
      sweep: strong ? 0.55 : 0.35,
      filter: { freq: 300, freqEnd: strong ? 1200 : 400, q: 2 },
      env: { a: 0.04, d: 0.2, s: 0.5, hold: strong ? 0.3 : 0.08, r: 0.25, peak: strong ? 0.06 : 0.025 }
    });
    this.synthNoise({
      filterType: "bandpass",
      freq: strong ? 600 : 400,
      freqEnd: strong ? 3200 : 900,
      sweep: 0.5,
      q: 1.2,
      env: { a: 0.05, d: 0.2, s: 0.6, hold: strong ? 0.3 : 0.1, r: 0.35, peak: strong ? 0.1 : 0.035 }
    });
  }
  playLaunch() {
    this.playTone(900, 0.18, "square", 0.12, 220);
    this.playNoiseBurst(0.14, 0.1, 1200);
  }
  playAlarm() {
    for (let i = 0; i < 3; i++) {
      this.playTone(880, 0.12, "square", 0.1, 660, i * 0.24);
    }
  }
  playMissileLock() {
    this.playTone(1400, 0.06, "square", 0.08);
    this.playTone(1400, 0.06, "square", 0.08, null, 0.12);
  }
  playExplosionBig() {
    // Ruido blanco filtrado que se cierra + golpe sub-grave
    this.synthNoise({ freq: 2400, freqEnd: 160, sweep: 0.8, q: 0.9, env: { a: 0.004, d: 0.18, s: 0.45, hold: 0.1, r: 0.6, peak: 0.42 } });
    this.synthVoice({ type: "sine", freq: 120, freqEnd: 32, sweep: 0.5, env: { a: 0.003, d: 0.12, s: 0.5, r: 0.45, peak: 0.42 } });
    this.synthVoice({ type: "sawtooth", freq: 170, freqEnd: 40, sweep: 0.7, filter: { freq: 900, freqEnd: 120 }, env: { a: 0.01, d: 0.2, s: 0.3, r: 0.4, peak: 0.16 } });
  }
  /* ---------- Modo Giga-CosmoBot ---------- */
  // Transformación: acorde de sierras (La mayor) que sube una octava con pitch bend y filtro que se
  // abre, sub-grave que cae, soplo de energía y golpe metálico "ガシャン" al encajar la armadura
  playGigaTransform() {
    if (!this.ctx) return;
    [110, 164.81, 220, 277.18].forEach((f, i) =>
      this.synthVoice({ type: "sawtooth", freq: f, freqEnd: f * 2, sweep: 0.55, detune: i % 2 ? 7 : -7, filter: { freq: 600, freqEnd: 4200 }, env: { a: 0.05, d: 0.3, s: 0.7, hold: 0.35, r: 0.5, peak: 0.09 } })
    );
    this.synthVoice({ type: "sine", freq: 70, freqEnd: 36, sweep: 0.9, env: { a: 0.01, d: 0.25, s: 0.7, hold: 0.3, r: 0.5, peak: 0.45 } });
    this.synthNoise({ freq: 300, freqEnd: 5000, sweep: 0.5, q: 1.2, filterType: "bandpass", env: { a: 0.3, d: 0.1, s: 0.3, r: 0.25, peak: 0.12 } });
    this.synthNoise({ delay: 0.4, freq: 2600, freqEnd: 400, sweep: 0.3, q: 2.5, filterType: "bandpass", env: { a: 0.002, d: 0.08, s: 0.3, r: 0.25, peak: 0.35 } });
    this.fmBell(392, { delay: 0.4, peak: 0.12, decay: 0.6, ratio: 2.76, index: 3 });
  }
  // Capa grave que da cuerpo a cualquier disparo mientras dura el Modo Giga
  playGigaShot() {
    this.synthVoice({ type: "sine", freq: 150, freqEnd: 48, sweep: 0.14, env: { a: 0.003, d: 0.05, s: 0.4, r: 0.1, peak: 0.3 } });
    this.synthVoice({ type: "square", freq: 110, freqEnd: 55, sweep: 0.1, filter: { freq: 700 }, env: { a: 0.002, d: 0.04, s: 0.3, r: 0.06, peak: 0.07 } });
  }
  // Pitido de aviso de los últimos 3 s (más agudo en el último segundo)
  playGigaWarning(urgent) {
    this.synthVoice({ type: "square", freq: urgent ? 1320 : 990, filter: { freq: 3200 }, env: { a: 0.002, d: 0.04, s: 0.5, hold: 0.03, r: 0.05, peak: 0.1 } });
  }
  // Aterrizaje con la armadura puesta: golpe sub-grave
  playGigaStomp() {
    this.synthVoice({ type: "sine", freq: 95, freqEnd: 40, sweep: 0.18, env: { a: 0.002, d: 0.06, s: 0.3, r: 0.12, peak: 0.32 } });
    this.synthNoise({ freq: 900, freqEnd: 200, sweep: 0.15, env: { a: 0.002, d: 0.05, s: 0.2, r: 0.08, peak: 0.14 } });
  }
  // Fin de la transformación: despresurización (siseo que se cierra + barrido descendente)
  playGigaPowerDown() {
    this.synthNoise({ freq: 5200, freqEnd: 600, sweep: 0.9, q: 0.6, filterType: "highpass", env: { a: 0.01, d: 0.2, s: 0.6, hold: 0.3, r: 0.5, peak: 0.22 } });
    this.synthVoice({ type: "sawtooth", freq: 440, freqEnd: 70, sweep: 0.8, filter: { freq: 2400, freqEnd: 200 }, env: { a: 0.01, d: 0.2, s: 0.5, hold: 0.2, r: 0.45, peak: 0.12 } });
  }

  playHardware() {
    // Arpegio pentatónico ascendente brillante
    [783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98].forEach((f, i) =>
      this.synthVoice({ type: "triangle", freq: f, delay: i * 0.055, env: { a: 0.004, d: 0.05, s: 0.4, r: 0.16, peak: 0.13 } })
    );
  }

  toggleSfx() {
    this.initContext();
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxLevel(), this.ctx.currentTime, 0.02);
    }
    if (!this.sfxEnabled) {
      this.setHoverActive(false);
    }
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.initContext();
    this.musicEnabled = !this.musicEnabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.04);
    }
    return this.musicEnabled;
  }

  // --- Efectos de sonido (SFX) ---
  playJump() {
    // Barrido ascendente con ADSR corto (triangular + armónico cuadrado suave)
    this.synthVoice({ type: "triangle", freq: 220, freqEnd: 620, sweep: 0.12, env: { a: 0.006, d: 0.06, s: 0.45, r: 0.09, peak: 0.28 } });
    this.synthVoice({ type: "square", freq: 440, freqEnd: 1240, sweep: 0.1, filter: { freq: 1800 }, env: { a: 0.004, d: 0.04, s: 0.2, r: 0.06, peak: 0.05 } });
  }

  playShoot() {
    // Láser: diente de sierra con caída de tono y filtro que se cierra
    this.synthVoice({ type: "sawtooth", freq: 980, freqEnd: 200, sweep: 0.09, filter: { freq: 3200, freqEnd: 700 }, env: { a: 0.003, d: 0.04, s: 0.35, r: 0.06, peak: 0.22 } });
    this.synthVoice({ type: "square", freq: 1960, freqEnd: 400, sweep: 0.05, env: { a: 0.002, d: 0.02, s: 0.2, r: 0.03, peak: 0.04 } });
  }

  playSuperAttack() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Capa 1: Sub-barrido potente de cañón plasma
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(140, now);
    osc1.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    osc1.frequency.exponentialRampToValueAtTime(95, now + 0.48);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.48);

    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.42, now + 0.03);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc1.connect(filter);
    filter.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(now);
    osc1.stop(now + 0.52);

    // Capa 2: Armónico brillante agudo
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(880, now);
    osc2.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
    osc2.frequency.exponentialRampToValueAtTime(440, now + 0.42);
    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now);
    osc2.stop(now + 0.46);
  }

  playSuperReady() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  setHoverActive(active) {
    if (!this.ctx || !this.sfxEnabled) active = false;
    if (active === this.hoverActive) return;
    this.hoverActive = active;

    const now = this.ctx ? this.ctx.currentTime : 0;
    if (active) {
      if (!this.hoverOsc) {
        this.hoverOsc = this.ctx.createOscillator();
        this.hoverGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 520;

        this.hoverOsc.type = "sawtooth";
        this.hoverOsc.frequency.value = 145;
        this.hoverGain.gain.value = 0.0001;

        this.hoverOsc.connect(filter);
        filter.connect(this.hoverGain);
        this.hoverGain.connect(this.sfxGain);
        this.hoverOsc.start();
      }
      this.hoverGain.gain.cancelScheduledValues(now);
      this.hoverGain.gain.setTargetAtTime(0.09, now, 0.03);
    } else if (this.hoverGain && this.ctx) {
      this.hoverGain.gain.cancelScheduledValues(now);
      this.hoverGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  playEnemyHit() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playEnemyDestroy() {
    // Explosión: ruido blanco filtrado (paso bajo que se cierra) + caída grave
    this.synthNoise({ freq: 3000, freqEnd: 300, sweep: 0.25, q: 1.1, env: { a: 0.002, d: 0.07, s: 0.35, r: 0.18, peak: 0.3 } });
    this.synthVoice({ type: "sawtooth", freq: 230, freqEnd: 50, sweep: 0.22, filter: { freq: 1400, freqEnd: 200 }, env: { a: 0.003, d: 0.08, s: 0.4, r: 0.14, peak: 0.24 } });
  }

  playFragileBreak() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playDamage() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.22);

    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playLevelComplete() {
    if (!this.sfxEnabled || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.25, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playCoinPickup() {
    this.playPentatonicPickup();
  }

  playTriShot() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playHeavyShot() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.2);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playPulseShot() {
    // Pulso sónico: seno con caída rápida y un eco suave
    this.synthVoice({ type: "sine", freq: 1550, freqEnd: 480, sweep: 0.06, env: { a: 0.002, d: 0.03, s: 0.3, r: 0.05, peak: 0.17 } });
    this.synthVoice({ type: "sine", freq: 1100, freqEnd: 420, sweep: 0.06, delay: 0.05, env: { a: 0.002, d: 0.03, s: 0.2, r: 0.05, peak: 0.05 } });
  }

  playShopBuy() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playShopError() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.12);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /* Portal bloqueado del Hub: zumbido grave de "acceso denegado" (dos pulsos descendentes) */
  playLockedError() {
    this.playTone(110, 0.2, "sawtooth", 0.17, 62);
    this.playTone(82, 0.26, "square", 0.13, 48, 0.17);
    this.playTone(55, 0.3, "sine", 0.2, 40, 0.02);
  }

  /* Rayo magnético: enganche (zumbido ascendente) y lanzamiento (latigazo descendente) */
  playMagnetGrab() {
    this.playTone(240, 0.16, "sawtooth", 0.08, 720);
    this.playTone(520, 0.22, "sine", 0.12, 1180, 0.05);
  }

  playMagnetThrow() {
    this.playTone(1400, 0.16, "square", 0.08, 260);
    this.playTone(900, 0.2, "sine", 0.12, 140, 0.02);
    this.playNoiseBurst(0.12, 0.1, 1800);
  }

  playTeleportIn() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.35);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  // --- Secuenciador musical por nivel ---
  startMusicLoop() {
    if (this.musicTimer) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 55);
  }

  scheduleMusic() {
    if (!this.ctx || !this.unlocked) return;
    const lookAhead = 0.18;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.playMusicStep(this.stepIndex, this.nextNoteTime);
      this.nextNoteTime += this.stepDuration;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  playMusicStep(step, time) {
    if (this.currentMood === "cyber") {
      // NIVEL 2: Autopista de Datos (Synthwave en La menor energético)
      if (step % 2 === 0) {
        const bass = [
          110.0, 110.0, 220.0, 110.0, 130.81, 130.81, 164.81, 146.83,
          98.0, 98.0, 196.0, 98.0, 146.83, 164.81, 130.81, 123.47
        ][(step / 2) % 16];
        this.triggerSynthNote(bass, time, 0.16, "sawtooth", 0.22, 620);
      }
      const lead = [
        440.0, 0, 523.25, 659.25, 0, 587.33, 523.25, 0,
        659.25, 0, 783.99, 659.25, 523.25, 0, 440.0, 0,
        392.0, 0, 493.88, 587.33, 0, 659.25, 587.33, 0,
        523.25, 587.33, 659.25, 0, 783.99, 0, 659.25, 0
      ][step];
      if (lead > 0) {
        this.triggerSynthNote(lead, time, 0.13, "square", 0.11, 2100);
      }
      if (step % 4 === 0) this.triggerKick(time, 0.34);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.045);

    } else if (this.currentMood === "foundry") {
      // NIVEL 4: Fundición de Microchips (Industrial en Mi menor / Frigio potente)
      if (step % 2 === 0) {
        const bass = [
          82.41, 82.41, 98.0, 82.41, 87.31, 87.31, 110.0, 82.41,
          82.41, 164.81, 82.41, 98.0, 123.47, 110.0, 98.0, 87.31
        ][(step / 2) % 16];
        this.triggerSynthNote(bass, time, 0.15, "sawtooth", 0.25, 520);
      }
      const riff = [
        329.63, 0, 349.23, 329.63, 0, 392.0, 329.63, 293.66,
        329.63, 0, 440.0, 392.0, 349.23, 0, 329.63, 0,
        246.94, 0, 329.63, 349.23, 0, 392.0, 440.0, 0,
        392.0, 349.23, 329.63, 293.66, 261.63, 0, 293.66, 0
      ][step];
      if (riff > 0) {
        this.triggerSynthNote(riff, time, 0.13, "square", 0.1, 1650);
      }
      if (step % 4 === 0 || step % 16 === 10) this.triggerKick(time, 0.36);
      if (step % 4 === 2 || step % 8 === 7) this.triggerHiHat(time, 0.055);

    } else if (this.currentMood === "tower") {
      // NIVEL 5: Torre de Comunicaciones (Electrónico urgente en La menor — escalada)
      // Bajo pulsante cada corchea — sensación de ascenso constante
      if (step % 2 === 0) {
        const bass = [
          110.0, 110.0, 130.81, 146.83, 110.0, 110.0, 130.81, 164.81,
          146.83, 146.83, 164.81, 196.0, 146.83, 146.83, 164.81, 110.0
        ][(step / 2) % 16];
        this.triggerSynthNote(bass, time, 0.12, "sawtooth", 0.22, 600);
      }
      // Riff sintetizador ascendente — La menor / Do mayor entrelazados
      const lead5 = [
        440.0, 0, 523.25, 587.33, 659.25, 0, 783.99, 0,
        659.25, 587.33, 523.25, 0, 440.0, 493.88, 523.25, 0,
        392.0, 0, 440.0, 523.25, 587.33, 659.25, 0, 783.99,
        880.0, 0, 783.99, 659.25, 587.33, 0, 523.25, 0
      ][step];
      if (lead5 > 0) {
        this.triggerSynthNote(lead5, time, 0.10, "square", 0.09, 2200);
      }
      // Arpeggio rápido cada 4 pasos — efecto de "señal de radio" subiendo
      if (step % 4 === 0) {
        const arp5freq = [523.25, 659.25, 783.99, 1046.5][(step / 4) % 4];
        this.triggerSynthNote(arp5freq, time, 0.07, "sine", 0.07, 3500);
      }
      // Kick fuerte en 1 y 3, hihat en 2 y 4 — drive electrónico
      if (step % 8 === 0 || step % 8 === 4) this.triggerKick(time, 0.38);
      if (step % 4 === 2) this.triggerHiHat(time, 0.06);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.025);

    } else if (this.currentMood === "ship") {
      // NIVEL 6: Autopista CosmoPad (Synthwave veloz en Mi menor)
      const bassShip = [82.41, 164.81, 82.41, 164.81, 98.0, 196.0, 110.0, 220.0][(step >> 2) % 8];
      this.triggerSynthNote(step % 2 === 0 ? bassShip : bassShip * 2, time, 0.09, "sawtooth", 0.18, 900);
      const leadShip = [
        659.25, 0, 783.99, 0, 987.77, 0, 880.0, 783.99,
        659.25, 0, 587.33, 0, 659.25, 783.99, 0, 0,
        523.25, 0, 659.25, 0, 783.99, 0, 1046.5, 987.77,
        880.0, 0, 783.99, 0, 659.25, 0, 587.33, 0
      ][step];
      if (leadShip > 0) this.triggerSynthNote(leadShip, time, 0.11, "square", 0.08, 2600);
      if (step % 4 === 0) this.triggerKick(time, 0.36);
      if (step % 8 === 4) this.triggerHiHat(time, 0.09);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.035);

    } else if (this.currentMood === "magnet") {
      // NIVEL 7: Núcleo Magnético (pulso grave en Re frigio, ping-pong de polaridades)
      if (step % 4 === 0) {
        const bassMag = [73.42, 73.42, 77.78, 73.42, 87.31, 77.78, 73.42, 65.41][(step >> 2) % 8];
        this.triggerSynthNote(bassMag, time, 0.42, "sawtooth", 0.26, 420);
      }
      const pingMag = [
        587.33, 0, 0, 1174.66, 0, 0, 622.25, 0,
        0, 880.0, 0, 0, 587.33, 0, 1244.51, 0,
        523.25, 0, 0, 1046.5, 0, 0, 587.33, 0,
        0, 698.46, 0, 0, 622.25, 0, 0, 0
      ][step];
      if (pingMag > 0) this.triggerSynthNote(pingMag, time, 0.2, "triangle", 0.12, 3000);
      if (step % 8 === 0 || step % 16 === 11) this.triggerKick(time, 0.34);
      if (step % 4 === 2) this.triggerHiHat(time, 0.04);

    } else if (this.currentMood === "beat") {
      // NIVEL 8: Fábrica de Ritmo (Four-on-the-floor 120 BPM; el compás manda en el escenario)
      if (step % 4 === 0) this.triggerKick(time, step % 16 === 0 ? 0.5 : 0.38);
      if (step % 8 === 4) this.triggerHiHat(time, 0.1);
      if (step % 4 === 2) this.triggerHiHat(time, 0.06);
      if (step % 2 === 0 && step % 4 !== 0) {
        const bassBeat = [110.0, 110.0, 130.81, 98.0][(step >> 3) % 4];
        this.triggerSynthNote(bassBeat, time, 0.12, "sawtooth", 0.22, 700);
      }
      if (step % 16 === 0) {
        // Acorde de cambio de color (rojo ⇄ azul) en cada inicio de compás
        const root = step === 0 ? 440.0 : 392.0;
        [root, root * 1.26, root * 1.5].forEach((f) => this.triggerSynthNote(f, time, 0.32, "square", 0.07, 2400));
      }
      const arpBeat = [880.0, 0, 659.25, 0, 1046.5, 0, 659.25, 0][step % 8];
      if (arpBeat > 0 && step % 16 >= 8) this.triggerSynthNote(arpBeat, time, 0.07, "triangle", 0.07, 4000);

    } else if (this.currentMood === "train") {
      // NIVEL 9: Tren de Datos (breakbeat urgente en Si menor)
      const bassTrain = [61.74, 61.74, 123.47, 61.74, 73.42, 73.42, 146.83, 82.41][(step >> 2) % 8];
      if (step % 2 === 0) this.triggerSynthNote(bassTrain, time, 0.08, "sawtooth", 0.22, 800);
      const leadTrain = [
        493.88, 0, 587.33, 493.88, 0, 739.99, 0, 659.25,
        0, 587.33, 0, 493.88, 554.37, 0, 587.33, 0,
        493.88, 0, 587.33, 739.99, 0, 880.0, 0, 739.99,
        659.25, 0, 587.33, 0, 554.37, 0, 493.88, 0
      ][step];
      if (leadTrain > 0) this.triggerSynthNote(leadTrain, time, 0.09, "square", 0.08, 2200);
      if (step % 8 === 0 || step % 8 === 3 || step % 16 === 10) this.triggerKick(time, 0.36);
      if (step % 8 === 4) this.triggerHiHat(time, 0.1);
      else this.triggerHiHat(time, 0.02);

    } else if (this.currentMood === "mirror") {
      // NIVEL 10: Dimensión Espejo (misma melodía, timbre chiptune en 8-BITS o pad HD)
      const retro = Boolean(this.altVoice);
      const bassMir = [130.81, 130.81, 103.83, 103.83, 116.54, 116.54, 98.0, 98.0][(step >> 2) % 8];
      if (step % 2 === 0) {
        this.triggerSynthNote(bassMir, time, retro ? 0.1 : 0.22, retro ? "triangle" : "sawtooth", retro ? 0.26 : 0.16, retro ? 5000 : 520);
      }
      const leadMir = [
        523.25, 0, 622.25, 783.99, 0, 622.25, 523.25, 0,
        466.16, 0, 587.33, 698.46, 0, 587.33, 466.16, 0,
        415.3, 0, 523.25, 622.25, 0, 830.61, 783.99, 0,
        698.46, 0, 622.25, 587.33, 523.25, 0, 466.16, 0
      ][step];
      if (leadMir > 0) {
        this.triggerSynthNote(leadMir, time, retro ? 0.08 : 0.22, retro ? "square" : "sine", retro ? 0.08 : 0.2, retro ? 6000 : 3400);
      }
      if (step % 4 === 0) this.triggerKick(time, retro ? 0.26 : 0.32);
      if (step % 4 === 2) this.triggerHiHat(time, retro ? 0.07 : 0.04);

    } else if (this.currentMood === "neotokyo") {
      // NIVELES 11/14: Neo-Tokio bajo la lluvia (escala Yo en Re, bajo de sintetizador + koto)
      if (step % 2 === 0) {
        const bassNT = [146.83, 146.83, 196.0, 146.83, 220.0, 196.0, 164.81, 196.0][(step >> 2) % 8];
        this.triggerSynthNote(bassNT, time, 0.16, "sawtooth", 0.2, 700);
      }
      const leadNT = [
        587.33, 0, 659.25, 0, 783.99, 880.0, 0, 783.99,
        659.25, 0, 587.33, 0, 493.88, 0, 587.33, 0,
        880.0, 0, 987.77, 880.0, 0, 783.99, 659.25, 0,
        783.99, 0, 659.25, 587.33, 0, 493.88, 587.33, 0
      ][step];
      if (leadNT > 0) this.triggerSynthNote(leadNT, time, 0.12, "triangle", 0.16, 3600);
      if (step % 8 === 4) this.triggerSynthNote(1174.66, time, 0.06, "square", 0.05, 5000);
      if (step % 4 === 0) this.triggerKick(time, 0.32);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.04);

    } else if (this.currentMood === "shinkansen") {
      // NIVEL 14 (acto 2): techo del tren bala a 500 km/h (Hirajoshi en La, 160 BPM)
      if (step % 2 === 0) {
        const bassSK = [110.0, 110.0, 130.81, 110.0, 164.81, 174.61, 164.81, 123.47][(step >> 1) % 8];
        this.triggerSynthNote(bassSK, time, 0.1, "sawtooth", 0.22, 900);
      }
      const leadSK = [
        440.0, 493.88, 523.25, 0, 659.25, 0, 698.46, 659.25,
        523.25, 0, 493.88, 440.0, 0, 329.63, 440.0, 0,
        880.0, 0, 698.46, 659.25, 0, 523.25, 493.88, 0,
        523.25, 659.25, 698.46, 0, 880.0, 0, 987.77, 0
      ][step];
      if (leadSK > 0) this.triggerSynthNote(leadSK, time, 0.09, "square", 0.1, 2600);
      if (step % 2 === 0) this.triggerKick(time, step % 4 === 0 ? 0.34 : 0.2);
      else this.triggerHiHat(time, 0.05);

    } else if (this.currentMood === "overlord") {
      // NIVEL 15 (jefe final): Overlord Glitch (escala In en Re, gong y pulso pesado)
      const bassOV = [73.42, 73.42, 77.78, 73.42, 98.0, 110.0, 116.54, 110.0][(step >> 2) % 8];
      if (step % 2 === 0) this.triggerSynthNote(bassOV, time, 0.2, "sawtooth", 0.26, 520);
      const leadOV = [
        587.33, 0, 622.25, 0, 783.99, 0, 880.0, 932.33,
        880.0, 0, 783.99, 0, 622.25, 0, 587.33, 0,
        1174.66, 0, 932.33, 880.0, 0, 783.99, 0, 622.25,
        783.99, 0, 880.0, 0, 622.25, 587.33, 0, 0
      ][step];
      if (leadOV > 0) this.triggerSynthNote(leadOV, time, 0.14, this.altVoice ? "square" : "sawtooth", 0.11, this.altVoice ? 6000 : 2200);
      if (step % 4 === 0) this.triggerKick(time, 0.38);
      if (step % 8 === 4) this.triggerHiHat(time, 0.08);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.035);

    } else if (this.currentMood === "credits") {
      // CRÉDITOS FINALES: balada synthpop en Do mayor (I-V-vi-IV, un acorde por vuelta de 32 pasos)
      if (step === 0) this.creditsBar = ((this.creditsBar || 0) + 1) % 4;
      const bar = this.creditsBar || 0;
      const chords = [
        [130.81, 261.63, 329.63, 392.0, 523.25],  // Do
        [98.0, 246.94, 293.66, 392.0, 493.88],    // Sol
        [110.0, 220.0, 261.63, 329.63, 440.0],    // La menor
        [87.31, 220.0, 261.63, 349.23, 440.0]     // Fa
      ][bar];
      if (step % 4 === 0) this.triggerSynthNote(chords[0], time, 0.42, "triangle", 0.34, 700);
      if (step % 4 === 2) this.triggerSynthNote(chords[0] * 2, time, 0.18, "triangle", 0.16, 900);
      const arp = [1, 2, 3, 4, 3, 2, 1, 2][step % 8];
      this.triggerSynthNote(chords[arp] * 2, time, 0.12, "sine", 0.07, 5000);
      const melodies = [
        [783.99, 0, 659.25, 0, 783.99, 880.0, 783.99, 0, 659.25, 0, 587.33, 523.25, 587.33, 0, 0, 0],
        [783.99, 0, 739.99, 0, 783.99, 987.77, 880.0, 0, 783.99, 0, 739.99, 587.33, 659.25, 0, 0, 0],
        [880.0, 0, 783.99, 0, 659.25, 783.99, 880.0, 0, 1046.5, 0, 987.77, 880.0, 783.99, 0, 659.25, 0],
        [698.46, 0, 659.25, 0, 698.46, 880.0, 1046.5, 0, 987.77, 0, 880.0, 783.99, 659.25, 0, 587.33, 0]
      ][bar];
      if (step % 2 === 0) {
        const n = melodies[(step / 2) % 16];
        if (n > 0) this.triggerSynthNote(n, time, 0.3, "square", 0.07, 2600);
      }
      if (step % 8 === 0) this.triggerKick(time, 0.3);
      if (step % 8 === 4) this.triggerHiHat(time, 0.07);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.025);

    } else if (this.currentMood === "gardens") {
      // NIVEL 3: Jardines Sintéticos (Dórico cristalino y melódico en Re)
      if (step % 4 === 0) {
        const bass = [146.83, 146.83, 174.61, 130.81, 146.83, 196.0, 164.81, 130.81][(step / 4) % 8];
        this.triggerSynthNote(bass, time, 0.36, "triangle", 0.32, 650);
      }
      const arp = [
        293.66, 440.0, 523.25, 659.25, 587.33, 440.0, 523.25, 0,
        349.23, 523.25, 659.25, 783.99, 659.25, 523.25, 587.33, 0,
        293.66, 440.0, 587.33, 698.46, 659.25, 587.33, 523.25, 440.0,
        392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 523.25, 0
      ][step];
      if (arp > 0) {
        this.triggerSynthNote(arp, time, 0.21, "sine", 0.24, 4000);
      }
      if (step % 8 === 0 || step % 8 === 6) this.triggerKick(time, 0.24);
      if (step % 4 === 2) this.triggerHiHat(time, 0.025);

    } else {
      // NIVEL 1: Bahía de Calibración (Orbital optimista en Do mayor)
      if (step % 2 === 0) {
        const bass = [
          130.81, 130.81, 164.81, 130.81, 196.0, 196.0, 164.81, 146.83,
          110.0, 110.0, 130.81, 110.0, 146.83, 146.83, 164.81, 196.0
        ][(step / 2) % 16];
        this.triggerSynthNote(bass, time, 0.18, "triangle", 0.34, 700);
      }
      const lead = [
        523.25, 0, 659.25, 783.99, 0, 659.25, 523.25, 0,
        587.33, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
        440.0, 0, 523.25, 659.25, 0, 523.25, 440.0, 0,
        587.33, 659.25, 783.99, 0, 659.25, 0, 587.33, 0
      ][step];
      if (lead > 0) {
        this.triggerSynthNote(lead, time, 0.14, "sine", 0.22, 3200);
      }
      if (step % 4 === 0) this.triggerKick(time, 0.3);
      else if (step % 2 === 1) this.triggerHiHat(time, 0.038);
    }
  }

  triggerSynthNote(freq, time, duration, type, vol, cutoff) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  triggerKick(time, vol = 0.3) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(115, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.11);
  }

  triggerHiHat(time, vol = 0.04) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(4200, time);
    filter.type = "highpass";
    filter.frequency.setValueAtTime(3200, time);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.035);
  }
}

