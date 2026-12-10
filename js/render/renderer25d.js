"use strict";
/* Renderer25D: "falso 3D" sobre Canvas 2D, sin WebGL.

   · Extrusión por punto de fuga: cada caja tiene su cara frontal en el plano de juego (Z = 1)
     y una cara trasera proyectada hacia el punto de fuga (Cx, Cy) de la cámara:
         Xback = Xfront + (Cx − Xfront) · d        Yback = Yfront + (Cy − Yfront) · d
     Orden del pintor: cara trasera (50 % más oscura) → caras laterales/superior/inferior
     con sombreado direccional → cara frontal (la dibuja el código de siempre).
   · Capas (slices) traseras oscurecidas para dar volumen a enemigos y a CosmoBot.
   · Suelo en perspectiva "Mode 7" por scanlines: z(y) = 1 / (y − Yh).
   · Primer plano (Z = 1.35) que pasa por delante de CosmoBot y niebla sobre los planos lejanos.

   Coordenadas: el mundo se dibuja con ctx trasladado por −cameraY y x = mundo − cameraX,
   así que el punto de fuga en ese espacio es (W/2, cameraY + H·vanishY). */

const Renderer25D = {
  quality: "high", // "high" | "medium" | "low" (lo ajusta QualityManager)
  enabled: true,   // false en la dimensión 8-BITS (renderizado plano)
  _shadeCache: new Map(),

  vanishingPoint(cameraY) {
    return { x: CANVAS_WIDTH / 2, y: cameraY + CANVAS_HEIGHT * RENDER_25D.vanishY };
  },

  /* Oscurece (f < 1) o aclara (f > 1) un color #RRGGBB. Resultado cacheado. */
  shade(hex, f) {
    const key = hex + "|" + f;
    let out = this._shadeCache.get(key);
    if (out) return out;
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = (v) => {
      const c = f <= 1 ? v * f : v + (255 - v) * (f - 1);
      return Math.max(0, Math.min(255, Math.round(c)));
    };
    out = `rgb(${ch((n >> 16) & 255)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
    this._shadeCache.set(key, out);
    return out;
  },

  /* Color base de las caras extruidas según el tipo de plataforma */
  platformColor(plat, theme) {
    if (plat.volColor) return plat.volColor;
    if (plat.kind === "wagon") {
      return { ice: "#0E7490", bouncy: "#701A75", cargo: "#78350F" }[plat.wagonType] || "#334155";
    }
    if (plat.kind === "beat") return plat.color === "red" ? "#9F1239" : "#075985";
    if (plat.dim === "hd") return "#6D28D9";
    if (plat.isPylon) return "#A16207";
    if (plat.kind === "fragile") return "#92400E";
    const body = theme && theme.platformBody;
    return /^#[0-9a-f]{6}$/i.test(body || "") ? body : "#334155";
  },

  /* Dibuja las caras de volumen de una caja (sin la cara frontal) */
  drawBoxVolume(ctx, x0, y0, w, h, vp, d, base, rim) {
    const x1 = x0 + w;
    const y1 = y0 + h;
    const bx0 = x0 + (vp.x - x0) * d;
    const by0 = y0 + (vp.y - y0) * d;
    const bx1 = x1 + (vp.x - x1) * d;
    const by1 = y1 + (vp.y - y1) * d;

    // 1. Cara trasera (50 % más oscura)
    ctx.fillStyle = this.shade(base, 0.5);
    ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);

    // 2. Caras laterales visibles según la posición respecto al punto de fuga
    const quad = (ax, ay, bx, by, cx, cy, dx, dy, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.lineTo(dx, dy);
      ctx.closePath();
      ctx.fill();
    };
    if (y0 > vp.y) quad(x0, y0, x1, y0, bx1, by0, bx0, by0, this.shade(base, 1.28)); // superior (clara)
    if (y1 < vp.y) quad(x0, y1, x1, y1, bx1, by1, bx0, by1, this.shade(base, 0.42)); // inferior (oscura)
    if (x0 > vp.x) quad(x0, y0, x0, y1, bx0, by1, bx0, by0, this.shade(base, 0.68)); // lateral izquierda
    if (x1 < vp.x) quad(x1, y0, x1, y1, bx1, by1, bx1, by0, this.shade(base, 0.68)); // lateral derecha

    // Rim light: borde trasero de la cara superior iluminado
    if (rim && y0 > vp.y) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx1, by0);
      ctx.stroke();
    }
  },

  /* Paso 1 del pintor para todas las plataformas: volúmenes detrás de las caras frontales */
  drawPlatformVolumes(ctx, level, platforms, cameraX, cameraY) {
    if (!this.enabled || this.quality === "low") return;
    const vp = this.vanishingPoint(cameraY);
    const d = RENDER_25D.platformDepth;
    const rim = level.theme && level.theme.platformTrim ? level.theme.platformTrim : "rgba(255,255,255,0.6)";
    ctx.save();
    for (const plat of platforms) {
      if (plat.active === false || plat.kind === "gate" || plat.socket || plat.noVolume) continue;
      const sx = plat.x - cameraX;
      if (sx + plat.w < -120 || sx > CANVAS_WIDTH + 120) continue;
      if (plat.y + plat.h < cameraY - 140 || plat.y > cameraY + CANVAS_HEIGHT + 140) continue; // culling vertical
      const sy = plat.cargoState === "shaking" ? plat.y + Math.sin(performance.now() * 0.05) * 1.5 : plat.y;
      this.drawBoxVolume(ctx, sx, sy, plat.w, plat.h, vp, d, this.platformColor(plat, level.theme), rim);
    }
    ctx.restore();
  },

  /* Neón selectivo en el borde superior de cada plataforma (composición aditiva).
     En escenarios nocturnos cada plataforma toma un neón de la paleta (cian / magenta / amarillo
     eléctrico) según su posición; de día se usa sólo el color del tema, más suave.
     Las plataformas cerca del centro de la pantalla brillan menos para no saturar la zona de acción. */
  NEON_PALETTE: ["#00F0FF", "#FF2BD6", "#FFE14D"],
  drawRimLights(ctx, level, platforms, cameraX, cameraY = null) {
    if (!this.enabled || this.quality === "low") return;
    const trim = level.theme && /^#[0-9a-f]{6}$/i.test(level.theme.platformTrim || "") ? level.theme.platformTrim : "#00F0FF";
    const night = lightingPresetFor(level) !== "default";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const plat of platforms) {
      if (plat.active === false || plat.kind === "gate" || plat.socket || plat.noRim || plat.w < 24) continue;
      const sx = plat.x - cameraX;
      if (sx + plat.w < -40 || sx > CANVAS_WIDTH + 40) continue;
      if (cameraY != null && (plat.y + plat.h < cameraY - 40 || plat.y > cameraY + CANVAS_HEIGHT + 40)) continue;
      const color = night ? this.NEON_PALETTE[Math.abs(Math.floor(plat.x / 97 + plat.y / 53)) % 3] : trim;
      const dCenter = Math.abs(sx + plat.w / 2 - CANVAS_WIDTH / 2) / (CANVAS_WIDTH * 0.35);
      const k = (night ? 1 : 0.55) * (0.5 + 0.5 * Math.min(1, dCenter));
      // Resplandor suave (6 px) + núcleo nítido (2 px)
      ctx.globalAlpha = 0.16 * k;
      ctx.fillStyle = color;
      ctx.fillRect(sx + 2, plat.y - 4, plat.w - 4, 7);
      ctx.globalAlpha = 0.55 * k;
      ctx.fillRect(sx + 3, plat.y - 1, plat.w - 6, 2);
    }
    ctx.restore();
  },

  /* Capas traseras de una entidad: la redibuja desplazada hacia el punto de fuga y oscurecida */
  /* Sin ctx.filter (lento en Canvas por software y ausente en WebViews antiguos de Android):
     la entidad se dibuja en un lienzo pequeño, se oscurece con "source-atop" y se pega
     desplazada hacia el punto de fuga. drawFn(c) debe dibujar en el contexto c que recibe. */
  _sliceCanvas: null,
  _sliceCtx: null,
  drawSlices(ctx, cx, cy, cameraY, drawFn) {
    if (!this.enabled || this.quality !== "high") return;
    const vp = this.vanishingPoint(cameraY);
    const d = RENDER_25D.entityDepth;
    const dx = (vp.x - cx) * d;
    const dy = (vp.y - cy) * d;
    if (Math.abs(dx) + Math.abs(dy) < 0.8) return;
    const S = 200;
    if (!this._sliceCanvas) {
      this._sliceCanvas = document.createElement("canvas");
      this._sliceCanvas.width = S;
      this._sliceCanvas.height = S;
      this._sliceCtx = this._sliceCanvas.getContext("2d");
    }
    const sc = this._sliceCtx;
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalCompositeOperation = "source-over";
    sc.globalAlpha = 1;
    sc.clearRect(0, 0, S, S);
    sc.save();
    sc.translate(S / 2 - cx, S / 2 - cy);
    drawFn(sc);
    sc.restore();
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalCompositeOperation = "source-atop";
    sc.globalAlpha = 1;
    sc.fillStyle = "rgba(6, 8, 22, 0.64)";
    sc.fillRect(0, 0, S, S);
    sc.globalCompositeOperation = "source-over";
    ctx.drawImage(this._sliceCanvas, cx - S / 2 + dx, cy - S / 2 + dy);
  },

  /* Suelo "Mode 7" por scanlines desde el horizonte Yh hasta el borde inferior.
     opts: { horizonY, bottomY, scrollX, scrollZ, colorA, colorB, line, fog, tile } */
  drawMode7Floor(ctx, opts) {
    const H = opts.bottomY || CANVAS_HEIGHT;
    const yh = opts.horizonY;
    const tile = opts.tile || 1;
    const k = opts.depthScale || 140; // escala de profundidad: z = k / (y − Yh)
    const step = this.quality === "low" ? 4 : 2;
    ctx.save();
    // Bandas de profundidad: color según floor(z + scrollZ)
    for (let y = yh + 1; y < H; y += step) {
      const z = k / (y - yh);
      const band = Math.floor((z + (opts.scrollZ || 0)) / tile);
      ctx.fillStyle = band % 2 === 0 ? opts.colorA : opts.colorB;
      ctx.fillRect(0, y, CANVAS_WIDTH, step);
    }
    // Líneas que convergen en el punto de fuga: su desplazamiento lateral escala con 1/z
    const vx = CANVAS_WIDTH / 2;
    const spacing = opts.spacing || 90;
    const shift = ((opts.scrollX || 0) % spacing + spacing) % spacing;
    const spread = (H - yh) / 40; // cuánto se abren las líneas en el borde inferior
    ctx.strokeStyle = opts.line;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = -24; i <= 24; i++) {
      const bottomX = vx + (i * spacing - shift) * spread * 0.32;
      ctx.moveTo(vx + (i * spacing - shift) * 0.06, yh);
      ctx.lineTo(bottomX, H);
    }
    ctx.stroke();
    // Trazos de velocidad sobre el suelo (más rápidos cuanto más cerca)
    if (opts.dash) {
      ctx.fillStyle = opts.dash;
      for (let r = 1; r <= 7; r++) {
        const y = yh + (H - yh) * Math.pow(r / 7, 1.6);
        const z = k / Math.max(1, y - yh);
        const speed = 1 / z;
        const len = 10 + speed * 6;
        const gap = 60 + speed * 40;
        const off = (((opts.scrollX || 0) * speed * 0.4) % gap + gap) % gap;
        for (let x = -off; x < CANVAS_WIDTH; x += gap) ctx.fillRect(x, y, len, Math.max(1, speed * 0.6));
      }
    }
    // Niebla hacia el horizonte
    if (opts.fog) {
      const g = ctx.createLinearGradient(0, yh, 0, yh + (H - yh) * 0.55);
      g.addColorStop(0, opts.fog);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, yh, CANVAS_WIDTH, H - yh);
    }
    ctx.restore();
  },

  /* Tinte atmosférico sobre el fondo (planos con Z < 1): más denso cerca del horizonte */
  drawAtmosphere(ctx, level) {
    if (!this.enabled) return;
    const theme = level.theme || {};
    const color = /^#[0-9a-f]{6}$/i.test(theme.skyBottom || "") ? theme.skyBottom : "#1E1B4B";
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.55, this.withAlpha(color, RENDER_25D.fogAlpha));
    g.addColorStop(1, this.withAlpha(color, RENDER_25D.fogAlpha * 0.6));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  },

  withAlpha(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  },

  /* Primer plano (Z = 1.35): pilares y cables desenfocados que cruzan por delante de CosmoBot.
     Se mueven 1.35 veces más rápido que la cámara (paralaje inverso). */
  drawForeground(ctx, level, cameraX, cameraY, time) {
    if (!this.enabled || this.quality === "low" || level.noForeground) return;
    const speed = RENDER_25D.foregroundSpeed;
    const spacing = 1150;
    const off = cameraX * speed;
    const first = Math.floor(off / spacing) - 1;
    const tint = level.theme && level.theme.platformBody ? level.theme.platformBody : "#0F172A";
    const accent = level.theme && level.theme.platformTrim ? level.theme.platformTrim : "#00F0FF";
    ctx.save();
    for (let k = first; k < first + 3; k++) {
      const seed = Math.abs((k * 2654435761) % 1000);
      const x = k * spacing - off + (seed % 300);
      const kind = seed % 3;
      if (x < -260 || x > CANVAS_WIDTH + 260) continue;
      ctx.globalAlpha = 0.82;
      if (kind === 0) {
        // Pilar inferior con borde iluminado
        const w = 70 + (seed % 40);
        const top = CANVAS_HEIGHT - 120 - (seed % 60);
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, "rgba(2, 6, 23, 0.0)");
        g.addColorStop(0.25, this.withAlpha(/^#[0-9a-f]{6}$/i.test(tint) ? tint : "#0F172A", 0.95));
        g.addColorStop(1, "rgba(2, 6, 23, 0.95)");
        ctx.fillStyle = g;
        ctx.fillRect(x, top, w, CANVAS_HEIGHT - top + 10);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x + w * 0.25, top, w * 0.75, 3);
      } else if (kind === 1) {
        // Cable colgante en catenaria
        const y0 = -10;
        const sag = 90 + (seed % 70);
        ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(x - 220, y0);
        ctx.quadraticCurveTo(x, y0 + sag * 2, x + 220, y0);
        ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x, y0 + sag, 4 + Math.sin(time * 4 + k) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Silueta de maquinaria desenfocada asomando por abajo (tuberías y una válvula)
        const top = CANVAS_HEIGHT - 46;
        const g = ctx.createLinearGradient(0, top - 30, 0, CANVAS_HEIGHT);
        g.addColorStop(0, "rgba(2, 6, 23, 0)");
        g.addColorStop(0.45, "rgba(2, 6, 23, 0.85)");
        g.addColorStop(1, "rgba(2, 6, 23, 0.95)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 60, CANVAS_HEIGHT + 4);
        ctx.quadraticCurveTo(x - 20, top - 10, x + 60, top);
        ctx.lineTo(x + 180, top + 6);
        ctx.quadraticCurveTo(x + 250, top + 10, x + 280, CANVAS_HEIGHT + 4);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x + 120, top + 14, 3 + Math.sin(time * 3 + k) * 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    void cameraY;
  }
};
