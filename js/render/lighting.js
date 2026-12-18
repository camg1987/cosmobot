"use strict";
/* Iluminación dinámica 2D.

   1. Mapa de luz a media resolución: se rellena con la luz ambiental del nivel y cada fuente
      (CosmoBot, propulsores, disparos, enemigos eléctricos...) suma un degradado radial ("lighter").
   2. El mapa se compone sobre la escena con "multiply": lo que no recibe luz se oscurece y las
      luces de color tiñen las caras extruidas cercanas.
   3. Halos aditivos ("lighter") encima, para que las fuentes brillen de verdad.

   Las luces se dan en coordenadas de mundo-pantalla (x − cameraX, y de mundo); el mapa usa la
   misma matriz que el mundo (incluidos zoom, inclinación y temblor), obtenida con getTransform. */

class LightingSystem {
  constructor() {
    this.scale = 0.5;
    this.canvas = document.createElement("canvas");
    this.canvas.width = Math.round(CANVAS_WIDTH * this.scale);
    this.canvas.height = Math.round(CANVAS_HEIGHT * this.scale);
    this.ctx = this.canvas.getContext("2d");
    this.lights = [];
    this.preset = LIGHTING_PRESETS.default;
    this.enabled = true;
    this.gradientCache = new Map();
  }

  setPreset(name) {
    this.preset = LIGHTING_PRESETS[name] || LIGHTING_PRESETS.default;
  }

  begin() {
    this.lights.length = 0;
  }

  /* color "#RRGGBB", radio en px, intensidad 0..1, halo = también brilla de forma aditiva */
  add(x, y, radius, color, intensity = 1, halo = false) {
    if (this.lights.length > 90) return;
    this.lights.push({ x, y, r: radius, color, i: intensity, halo });
  }

  rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }

  /* Compone la iluminación sobre la escena. worldMatrix = ctx.getTransform() del mundo. */
  apply(ctx, worldMatrix) {
    if (!this.enabled || !worldMatrix) return;
    const lc = this.ctx;
    const s = this.scale;

    // 1. Ambiente
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = "source-over";
    lc.fillStyle = this.preset.ambient;
    lc.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // 2. Fuentes de luz con la matriz del mundo (a media resolución)
    const m = worldMatrix;
    const k = s / GFX.scaleOf(ctx); // la matriz del mundo ya incluye la escala de nitidez
    lc.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
    lc.globalCompositeOperation = "lighter";
    const ls = this.preset.lightScale != null ? this.preset.lightScale : 1;
    for (const L of this.lights) {
      const g = lc.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, this.rgba(L.color, 0.9 * L.i * ls));
      g.addColorStop(0.45, this.rgba(L.color, 0.38 * L.i * ls));
      g.addColorStop(1, this.rgba(L.color, 0));
      lc.fillStyle = g;
      lc.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }

    // 3. Multiplicar sobre la escena (en espacio de pantalla)
    ctx.save();
    GFX.screenTransform(ctx);
    ctx.globalCompositeOperation = "multiply";
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.canvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.restore();

    // 4. Halos aditivos (en el espacio del mundo, ya activo en ctx)
    const glow = this.preset.glow;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const L of this.lights) {
      if (!L.halo) continue;
      const r = L.r * 0.5;
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, r);
      g.addColorStop(0, this.rgba(L.color, glow * L.i));
      g.addColorStop(1, this.rgba(L.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(L.x - r, L.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
}

/* Color de luz por tipo de enemigo (los eléctricos brillan más) */
const ENEMY_LIGHTS = {
  "short-circuit": { color: "#FDE047", r: 120, i: 0.9 },
  "kamikaze-circuit": { color: "#FDE047", r: 130, i: 0.9 },
  "pylon-battery": { color: "#FACC15", r: 170, i: 0.85 },
  "prism-turret": { color: "#F472B6", r: 120, i: 0.7 },
  "glitch-mimic": { color: "#E879F9", r: 90, i: 0.6 },
  "spark-hopper": { color: "#5EEAD4", r: 110, i: 0.75 },
  "bomb-kite": { color: "#F472B6", r: 120, i: 0.7 },
  "hover-eye": { color: "#FB923C", r: 90, i: 0.55 },
  "turret-x": { color: "#F87171", r: 90, i: 0.5 },
  "static-drone": { color: "#FB923C", r: 100, i: 0.7 },
  "heli-drone": { color: "#FB7185", r: 150, i: 0.7 },
  "modem-core": { color: "#F472B6", r: 260, i: 0.6 }
};

/* Ajuste automático de calidad para mantener ~60 FPS (pensado también para móviles Android) */
const QualityManager = {
  avg: 1 / 60,
  slowTime: 0,
  fastTime: 0,
  level: 2, // 2 = alta, 1 = media, 0 = baja
  names: ["low", "medium", "high"],

  sample(dt) {
    this.avg += (dt - this.avg) * 0.05;
    if (GFX.fixedLevel !== null) return; // Ajustes → calidad fija: no se adapta sola
    if (this.avg > 1 / 48) {
      this.slowTime += dt;
      this.fastTime = 0;
    } else if (this.avg < 1 / 58) {
      this.fastTime += dt;
      this.slowTime = 0;
    }
    if (this.slowTime > 2 && this.level > 0) {
      this.level -= 1;
      this.slowTime = 0;
      this.apply();
    } else if (this.fastTime > 12 && this.level < 2) {
      this.level += 1;
      this.fastTime = 0;
      this.apply();
    }
  },

  apply() {
    Renderer25D.quality = this.names[this.level];
    GFX.refresh(); // la nitidez y las sombras también dependen de la calidad
  }
};

/* Preset de luz según el estilo visual del nivel */
function lightingPresetFor(level) {
  const style = level && level.theme ? level.theme.style : "";
  if (level && level.lighting) return level.lighting;
  if (style === "ship-highway" || style === "magnet-core" || style === "beat-factory") return "dark";
  if (style === "orbital" || style === "synthetic-gardens") return "default";
  return "night";
}
