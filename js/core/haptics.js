"use strict";
/* Vibración háptica (Android / navegadores con navigator.vibrate).

   Haptics.play("damage") lanza un patrón con nombre; la intensidad del ajuste alarga o acorta
   cada pulso. Un pequeño enfriamiento por patrón evita que una ráfaga de eventos (p. ej. diez
   enemigos destruidos a la vez por el Súper) deje el móvil vibrando sin parar.
   Ajustes → Vibración (on/off e intensidad). En PC sin vibración no hace nada. */

const HAPTIC_PATTERNS = {
  tap: { p: [12], cd: 0.03 },
  ui: { p: [8], cd: 0.05 },
  shoot: { p: [6], cd: 0.12 },
  damage: { p: [55, 40, 70], cd: 0.3 },
  fall: { p: [90], cd: 0.4 },
  kill: { p: [14], cd: 0.08 },
  heavyKill: { p: [30, 30, 40], cd: 0.15 },
  bossHit: { p: [22], cd: 0.12 },
  super: { p: [40, 30, 90], cd: 0.4 },
  giga: { p: [60, 40, 60, 40, 160], cd: 1 },
  hardware: { p: [20, 40, 20, 40, 50], cd: 0.4 },
  checkpoint: { p: [30, 50, 30], cd: 0.6 },
  clear: { p: [40, 60, 40, 60, 120], cd: 1 },
  gameover: { p: [200, 80, 200], cd: 1 },
  achievement: { p: [25, 35, 25, 35, 80], cd: 0.6 },
  shield: { p: [40, 30, 40], cd: 0.3 },
  denied: { p: [30, 40, 30], cd: 0.3 }
};

const Haptics = {
  enabled: true,
  strength: 1,
  _last: {},

  get supported() {
    return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  },

  configure(settings) {
    this.enabled = !settings || settings.haptics !== false;
    this.strength = settings && settings.hapticStrength ? settings.hapticStrength : 1;
  },

  play(name) {
    if (!this.enabled || !this.supported) return;
    const pat = HAPTIC_PATTERNS[name];
    if (!pat) return;
    const now = performance.now() / 1000;
    if (this._last[name] && now - this._last[name] < pat.cd) return;
    this._last[name] = now;
    this._used = true;
    // Posiciones pares = vibrar (se escalan con la intensidad), impares = pausa
    const seq = pat.p.map((ms, i) => (i % 2 === 0 ? Math.max(4, Math.round(ms * this.strength)) : ms));
    try {
      navigator.vibrate(seq.length === 1 ? seq[0] : seq);
    } catch (_) {
      /* algunos WebView lo bloquean */
    }
  },

  /* Pulso directo en ms (controles táctiles) */
  pulse(ms) {
    if (!this.enabled || !this.supported) return;
    this._used = true;
    try {
      navigator.vibrate(Math.max(4, Math.round(ms * this.strength)));
    } catch (_) {
      /* nada */
    }
  },

  stop() {
    if (!this.supported || !this._used) return;
    try {
      navigator.vibrate(0);
    } catch (_) {
      /* nada */
    }
  }
};
