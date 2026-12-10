"use strict";
/* Calidad gráfica y nitidez de pantalla.

   1. NITIDEZ (devicePixelRatio): la resolución LÓGICA del juego sigue siendo 1120x630 (todo el
      código dibuja en esas coordenadas), pero el búfer real del canvas se multiplica por
      GFX.scale = tamaño en pantalla × devicePixelRatio / 1120, limitado por el ajuste de
      resolución y por la calidad actual (los móviles lentos se quedan en ×1).
      Cada fotograma empieza con ctx.setTransform(GFX.scale, …) (GFX.beginFrame) y el código
      que antes reiniciaba la matriz con setTransform(1, 0, 0, 1, 0, 0) usa GFX.screenTransform.

   2. SOMBRAS (shadowBlur): es lo más caro del Canvas 2D en Android. En vez de tocar los >100
      sitios que lo usan, se intercepta la propiedad shadowBlur del contexto: en calidad baja vale
      0 (sin desenfoque), en media la mitad y en alta se escala con GFX.scale para que el brillo
      tenga el mismo tamaño aparente en pantallas de alta densidad.

   3. FPS: media móvil para el contador opcional (Ajustes → Mostrar FPS) y el modo debug. */

const GFX = {
  scale: 1,           // píxeles reales por píxel lógico
  shadowMul: 1,       // multiplicador de shadowBlur en el canvas principal
  auxShadowMul: 1,    // multiplicador en los canvas auxiliares (logo, capas): sin escala de nitidez
  fixedLevel: null,   // null = calidad automática; 0/1/2 = baja/media/alta fija
  maxScale: 2,        // límite elegido en Ajustes → Resolución
  fps: 60,
  frameMs: 16.7,
  _canvas: null,

  /* Ajustes → calidad y resolución */
  configure(settings) {
    const q = settings ? settings.quality : "auto";
    this.fixedLevel = q === "high" ? 2 : q === "medium" ? 1 : q === "low" ? 0 : null;
    const r = settings ? settings.resolution : "auto";
    this.maxScale = r === "max" ? 3 : r === "balanced" ? 1.5 : r === "low" ? 1 : 2;
    if (this.fixedLevel !== null && typeof QualityManager !== "undefined") {
      QualityManager.level = this.fixedLevel;
      QualityManager.apply();
    }
    this.refresh();
  },

  /* Recalcula escala y sombras (cambio de tamaño, de calidad o de ajustes) */
  refresh() {
    const level = typeof QualityManager !== "undefined" ? QualityManager.level : 2;
    const canvas = this._canvas;
    let target = 1;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const cssW = rect.width || CANVAS_WIDTH;
      target = (cssW * dpr) / CANVAS_WIDTH;
    }
    // La calidad baja renderiza a ×1 (lo más barato); la media como mucho a ×1.5
    const qualityCap = level === 0 ? 1 : level === 1 ? 1.5 : this.maxScale;
    const scale = Math.max(1, Math.min(target, this.maxScale, qualityCap));
    const rounded = Math.round(scale * 4) / 4; // pasos de 0.25 para no reasignar el búfer sin parar
    if (canvas && rounded !== this.scale) {
      this.scale = rounded;
      canvas.width = Math.round(CANVAS_WIDTH * rounded);
      canvas.height = Math.round(CANVAS_HEIGHT * rounded);
    } else if (!canvas) {
      this.scale = rounded;
    }
    this.auxShadowMul = level === 0 ? 0 : level === 1 ? 0.5 : 1;
    this.shadowMul = this.auxShadowMul * this.scale;
  },

  attach(canvas) {
    this._canvas = canvas;
    this.refresh();
    let pending = false;
    const onResize = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        this.refresh();
      });
    };
    window.addEventListener("resize", onResize);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);
    if (window.matchMedia) {
      // Cambio de densidad (mover la ventana a otro monitor)
      try {
        window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener("change", onResize);
      } catch (_) {
        /* navegadores antiguos */
      }
    }
  },

  /* Al principio de cada fotograma: matriz base = escala de nitidez */
  beginFrame(ctx) {
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
  },

  /* Sustituto de ctx.setTransform(1, 0, 0, 1, 0, 0) en el canvas principal */
  screenTransform(ctx) {
    const s = ctx.canvas === this._canvas ? this.scale : 1;
    ctx.setTransform(s, 0, 0, s, 0, 0);
  },

  /* Escala del canvas de un contexto (1 para los canvas auxiliares) */
  scaleOf(ctx) {
    return ctx && ctx.canvas === this._canvas ? this.scale : 1;
  },

  sampleFrame(dtSeconds) {
    if (dtSeconds <= 0) return;
    this.frameMs += (dtSeconds * 1000 - this.frameMs) * 0.08;
    this.fps = 1000 / this.frameMs;
  },

  drawFps(ctx) {
    const txt = `${Math.round(this.fps)} FPS · ${this.frameMs.toFixed(1)} ms · Q${typeof QualityManager !== "undefined" ? QualityManager.level : "?"} · ×${this.scale}`;
    ctx.save();
    this.screenTransform(ctx);
    ctx.font = "800 11px 'Segoe UI', sans-serif";
    const w = ctx.measureText(txt).width + 14;
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    ctx.fillRect(CANVAS_WIDTH - w - 8, CANVAS_HEIGHT - 26, w, 18);
    ctx.fillStyle = this.fps >= 55 ? "#4ADE80" : this.fps >= 40 ? "#FACC15" : "#F87171";
    ctx.textAlign = "left";
    ctx.fillText(txt, CANVAS_WIDTH - w - 1, CANVAS_HEIGHT - 13);
    ctx.restore();
  }
};

/* Intercepta shadowBlur una sola vez para todo el juego (ver cabecera) */
(function patchShadowBlur() {
  if (typeof CanvasRenderingContext2D === "undefined") return;
  const proto = CanvasRenderingContext2D.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, "shadowBlur");
  if (!desc || !desc.set || !desc.get) return;
  Object.defineProperty(proto, "shadowBlur", {
    configurable: true,
    enumerable: desc.enumerable,
    get() {
      return desc.get.call(this);
    },
    set(v) {
      const mul = this.canvas === GFX._canvas ? GFX.shadowMul : GFX.auxShadowMul;
      desc.set.call(this, mul === 1 || !v ? v : v * mul);
    }
  });
})();
