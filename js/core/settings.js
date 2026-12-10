"use strict";
/* Ajustes del jugador (se guardan dentro de saveData.settings).

   · Audio: volumen general, música y efectos (0..1) — SoundManager.applyVolumes
   · Gráficos: calidad (auto / alta / media / baja), nitidez máxima en pantallas de alta densidad
     y contador de FPS — GFX (js/core/gfx.js)
   · Vibración: activada e intensidad — Haptics (js/core/haptics.js)
   · Accesibilidad: menos temblor, menos destellos, alto contraste y modo asistido
   · Controles táctiles: tamaño, opacidad y modo zurdo
   · Tutorial del Sector 01

   Este fichero no toca el DOM ni el motor: sólo define los valores y sus límites. */

const Settings = {
  QUALITY: ["auto", "high", "medium", "low"],
  RESOLUTION: ["auto", "max", "balanced", "low"],

  defaults() {
    const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return {
      masterVol: 0.85,
      musicVol: 0.7,
      sfxVol: 0.85,
      quality: "auto",
      resolution: "auto",
      showFps: false,
      haptics: true,
      hapticStrength: 1,
      reduceShake: Boolean(reduced),
      reduceFlash: Boolean(reduced),
      highContrast: false,
      assist: false,
      touchScale: 1,
      touchOpacity: 0.9,
      touchLefty: false,
      tutorial: true
    };
  },

  sanitize(raw) {
    const d = this.defaults();
    if (!raw || typeof raw !== "object") return d;
    const num = (v, min, max, fb) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fb);
    const bool = (v, fb) => (v === undefined ? fb : Boolean(v));
    return {
      masterVol: num(raw.masterVol, 0, 1, d.masterVol),
      musicVol: num(raw.musicVol, 0, 1, d.musicVol),
      sfxVol: num(raw.sfxVol, 0, 1, d.sfxVol),
      quality: this.QUALITY.includes(raw.quality) ? raw.quality : d.quality,
      resolution: this.RESOLUTION.includes(raw.resolution) ? raw.resolution : d.resolution,
      showFps: bool(raw.showFps, d.showFps),
      haptics: bool(raw.haptics, d.haptics),
      hapticStrength: num(raw.hapticStrength, 0.3, 1.5, d.hapticStrength),
      reduceShake: bool(raw.reduceShake, d.reduceShake),
      reduceFlash: bool(raw.reduceFlash, d.reduceFlash),
      highContrast: bool(raw.highContrast, d.highContrast),
      assist: bool(raw.assist, d.assist),
      touchScale: num(raw.touchScale, 0.75, 1.4, d.touchScale),
      touchOpacity: num(raw.touchOpacity, 0.35, 1, d.touchOpacity),
      touchLefty: bool(raw.touchLefty, d.touchLefty),
      tutorial: bool(raw.tutorial, d.tutorial)
    };
  }
};

/* Accesos rápidos a los ajustes activos (los rellena GameEngine al cargar / cambiar ajustes) */
const A11Y = {
  shakeMul: 1,     // multiplicador del temblor de pantalla (0.25 con «menos temblor»)
  flash: true,     // destellos de impacto / RGB
  contrast: false  // contornos de alto contraste en peligros y disparos enemigos
};
