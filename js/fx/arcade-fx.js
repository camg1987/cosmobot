"use strict";
/* Capa de dirección de arte "Neo-Tokyo Arcade".

   ArcadeFX (engine.fx):
   · Onomatopeyas cinéticas en el mundo (katakana + romaji): aparecen con un "pop", inclinadas,
     con borde grueso, y se desvanecen en ~0.35 s.
   · Ondas expansivas 2.5D en el plano del suelo (elipse aplastada, 250 ms).
   · Líneas de velocidad manga en los bordes de la pantalla (opacidad según la velocidad).
   · Destello de impacto: 2-3 fotogramas de separación RGB + destello invertido en el punto del golpe.
   · Partículas ambientales por tema (pétalos de cerezo holográficos / chispas de neón) que
     se apartan al paso de CosmoBot.
   StyleMeter (engine.style): rango de estilo C → B → A → S → SS!

   Todo usa pools de tamaño fijo: no se crean objetos durante la partida. */

const ARCADE_FX = {
  popupLife: 0.35,
  waveLife: 0.25,
  maxPopups: 10,
  maxWaves: 8,
  ambientCount: 34,
  font: "'Segoe UI', 'Yu Gothic UI', 'Hiragino Sans', 'Noto Sans JP', 'Meiryo', sans-serif"
};

const STYLE_RANKS = [
  { id: "C", min: 0, color: "#94A3B8", call: null, jp: null },
  { id: "B", min: 120, color: "#38BDF8", call: "NICE!", jp: "ナイス!" },
  { id: "A", min: 300, color: "#4ADE80", call: "GREAT!", jp: "グレート!" },
  { id: "S", min: 540, color: "#FACC15", call: "PERFECT!", jp: "パーフェクト!" },
  { id: "SS", min: 820, color: "#FF2BD6", call: "SS! SUGOI!", jp: "すごい!!" }
];

class ArcadeFX {
  constructor() {
    this.popups = [];
    for (let i = 0; i < ARCADE_FX.maxPopups; i++) this.popups.push({ active: false });
    this.waves = [];
    for (let i = 0; i < ARCADE_FX.maxWaves; i++) this.waves.push({ active: false });
    this.ambient = [];
    for (let i = 0; i < ARCADE_FX.ambientCount; i++) this.ambient.push({});
    this.ambientKind = "neon";
    this.speed = 0;        // intensidad actual de las líneas de velocidad (0..1)
    this.speedTarget = 0;
    this.impact = { frames: 0, x: 0, y: 0, strength: 0 };
    this.time = 0;
    this.buf = null;       // buffers a media resolución para la separación RGB
  }

  reset(level, inHub) {
    for (const p of this.popups) p.active = false;
    for (const w of this.waves) w.active = false;
    this.speed = 0;
    this.impact.frames = 0;
    const style = level.theme ? level.theme.style : "";
    this.ambientKind = inHub || style === "orbital" || style === "synthetic-gardens" ? "sakura" : "neon";
    this.ambientReady = false;
  }

  /* ---------- Onomatopeyas ---------- */
  popup(x, y, text, opts = {}) {
    let slot = null;
    let oldest = null;
    for (const p of this.popups) {
      if (!p.active) {
        slot = p;
        break;
      }
      if (!oldest || p.life < oldest.life) oldest = p;
    }
    slot = slot || oldest;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.text = text;
    slot.sub = opts.sub || null;
    slot.color = opts.color || "#FFFFFF";
    slot.size = opts.size || 26;
    slot.maxLife = opts.life || ARCADE_FX.popupLife;
    slot.life = slot.maxLife;
    slot.tilt = opts.tilt != null ? opts.tilt : (Math.random() - 0.5) * 0.36;
    slot.vy = opts.vy != null ? opts.vy : -70;
  }

  /* ---------- Ondas expansivas en el plano del suelo ---------- */
  shockwave(x, y, opts = {}) {
    let slot = this.waves.find((w) => !w.active) || this.waves[0];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = opts.radius || 120;
    slot.color = opts.color || "#00F0FF";
    slot.maxLife = opts.life || ARCADE_FX.waveLife;
    slot.life = slot.maxLife;
  }

  /* ---------- Destello de impacto (coordenadas de mundo-pantalla) ---------- */
  impactFlash(x, y, strength = 1) {
    if (!A11Y.flash) return; // Ajustes → menos destellos
    this.impact.frames = strength >= 1 ? 3 : 2;
    this.impact.x = x;
    this.impact.y = y;
    this.impact.strength = strength;
  }

  /* ---------- Partículas ambientales ---------- */
  seedAmbient(a, camX, camY, anywhere) {
    a.x = camX + Math.random() * CANVAS_WIDTH;
    a.y = anywhere ? camY + Math.random() * CANVAS_HEIGHT : camY - 20;
    a.vx = this.ambientKind === "sakura" ? 18 + Math.random() * 26 : (Math.random() - 0.5) * 20;
    a.vy = this.ambientKind === "sakura" ? 16 + Math.random() * 20 : -8 - Math.random() * 16;
    a.rot = Math.random() * Math.PI * 2;
    a.spin = (Math.random() - 0.5) * 3;
    a.size = this.ambientKind === "sakura" ? 3.5 + Math.random() * 3 : 1.2 + Math.random() * 1.8;
    a.phase = Math.random() * Math.PI * 2;
    a.color = this.ambientKind === "sakura" ? (Math.random() < 0.7 ? "#FBCFE8" : "#F9A8D4") : Math.random() < 0.5 ? "#00F0FF" : "#FF2BD6";
    a.push = 0;
  }

  update(dt, engine) {
    this.time += dt;
    for (const p of this.popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= Math.pow(0.05, dt);
      if (p.life <= 0) p.active = false;
    }
    for (const w of this.waves) {
      if (!w.active) continue;
      w.life -= dt;
      if (w.life <= 0) w.active = false;
    }
    this.speed += (this.speedTarget - this.speed) * Math.min(1, dt * 8);

    // Partículas ambientales: viven en coordenadas de mundo alrededor de la cámara
    const camX = engine.cameraX;
    const camY = engine.cameraY;
    if (Renderer25D.quality === "low") return;
    if (!this.ambientReady) {
      for (const a of this.ambient) this.seedAmbient(a, camX, camY, true);
      this.ambientReady = true;
    }
    const p = engine.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const pspeed = Math.hypot(p.vx, p.vy);
    for (const a of this.ambient) {
      a.phase += dt * 2;
      a.rot += a.spin * dt;
      let vx = a.vx + Math.sin(a.phase) * (this.ambientKind === "sakura" ? 14 : 6);
      let vy = a.vy;
      // Estela de CosmoBot: al pasar cerca, las partículas salen despedidas en su dirección
      const dx = a.x - px;
      const dy = a.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < 90 * 90 && pspeed > 120) {
        const d = Math.sqrt(d2) || 1;
        a.push = Math.min(1, a.push + dt * 6);
        a.pvx = (dx / d) * 120 + p.vx * 0.5;
        a.pvy = (dy / d) * 120 + p.vy * 0.3;
      }
      if (a.push > 0) {
        vx += a.pvx * a.push;
        vy += a.pvy * a.push;
        a.push = Math.max(0, a.push - dt * 1.6);
        a.spin += (Math.random() - 0.5) * dt * 6;
      }
      a.x += vx * dt;
      a.y += vy * dt;
      // Envolver alrededor de la vista
      if (a.x < camX - 60) a.x += CANVAS_WIDTH + 120;
      else if (a.x > camX + CANVAS_WIDTH + 60) a.x -= CANVAS_WIDTH + 120;
      if (a.y > camY + CANVAS_HEIGHT + 40 || a.y < camY - 60) this.seedAmbient(a, camX, camY, false);
      if (this.ambientKind === "neon" && a.y < camY - 50) a.y = camY + CANVAS_HEIGHT + 30;
    }
  }

  /* Dibujo en el espacio del mundo (dentro de la transformación de cámara) */
  drawWorld(ctx, camX) {
    // Partículas ambientales
    if (Renderer25D.quality !== "low" && this.ambientReady) {
      ctx.save();
      if (this.ambientKind === "sakura") {
        for (const a of this.ambient) {
          const sx = a.x - camX;
          ctx.save();
          ctx.translate(sx, a.y);
          ctx.rotate(a.rot);
          ctx.scale(1, 0.55 + Math.sin(a.phase * 1.3) * 0.35); // el pétalo gira en 3D
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = a.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, a.size, a.size * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          // Borde holográfico
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = "#E0F2FE";
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.globalCompositeOperation = "lighter";
        for (const a of this.ambient) {
          ctx.globalAlpha = 0.35 + Math.sin(a.phase * 2) * 0.25;
          ctx.fillStyle = a.color;
          ctx.fillRect(a.x - camX - a.size / 2, a.y - a.size * 1.5, a.size, a.size * 3);
        }
      }
      ctx.restore();
    }

    // Ondas expansivas 2.5D (elipse en el plano del suelo)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const w of this.waves) {
      if (!w.active) continue;
      const k = 1 - w.life / w.maxLife;
      const ease = 1 - (1 - k) * (1 - k);
      const r = w.radius * ease;
      const sx = w.x - camX;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 2 + (1 - k) * 4;
      ctx.beginPath();
      ctx.ellipse(sx, w.y, r, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Anillo de "refracción": un segundo borde blanco ligeramente por dentro
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(sx, w.y, r * 0.86, r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Onomatopeyas
    for (const p of this.popups) {
      if (!p.active) continue;
      const k = 1 - p.life / p.maxLife;
      const pop = k < 0.18 ? 0.6 + (k / 0.18) * 0.55 : 1.15 - Math.min(0.15, (k - 0.18) * 0.4);
      const alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      ctx.save();
      ctx.translate(p.x - camX, p.y);
      ctx.rotate(p.tilt);
      ctx.transform(1, 0, -0.18, 1, 0, 0); // cursiva "angular"
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.font = `900 ${p.size}px ${ARCADE_FX.font}`;
      ctx.lineWidth = Math.max(4, p.size * 0.26);
      ctx.strokeStyle = "#0B0716";
      ctx.strokeText(p.text, 0, 0);
      // Sombra de color desplazada (estilo pegatina)
      ctx.fillStyle = Renderer25D.withAlpha(p.color, 0.55);
      ctx.fillText(p.text, 2, 2);
      // Relleno degradado: blanco arriba → color de la acción abajo
      const g = ctx.createLinearGradient(0, -p.size * 0.5, 0, p.size * 0.5);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.45, "#FFFFFF");
      g.addColorStop(1, p.color);
      ctx.fillStyle = g;
      ctx.fillText(p.text, 0, 0);
      if (p.sub) {
        ctx.font = `900 ${Math.round(p.size * 0.42)}px ${ARCADE_FX.font}`;
        ctx.lineWidth = 3;
        ctx.strokeText(p.sub, 0, p.size * 0.72);
        ctx.fillStyle = p.color;
        ctx.fillText(p.sub, 0, p.size * 0.72);
      }
      ctx.restore();
    }
  }

  /* Dibujo en espacio de pantalla, antes del HUD. toScreen(x, y) convierte mundo-pantalla → pantalla. */
  drawScreen(ctx, toScreen) {
    // Líneas de velocidad (manga): radiales, sólo en el anillo exterior de la pantalla
    if (this.speed > 0.04) {
      const cx = CANVAS_WIDTH / 2;
      const cy = CANVAS_HEIGHT / 2;
      const R = Math.hypot(cx, cy);
      ctx.save();
      ctx.strokeStyle = "#FFFFFF";
      ctx.globalAlpha = Math.min(0.42, this.speed * 0.42);
      ctx.lineCap = "round";
      const n = 34;
      const jitter = Math.floor(this.time * 30);
      for (let i = 0; i < n; i++) {
        const seed = (i * 7919 + jitter * 104729) % 1000;
        const a = (i / n) * Math.PI * 2 + (seed / 1000) * 0.16;
        const r0 = R * (0.72 + (seed % 97) / 97 * 0.14);
        ctx.lineWidth = 1 + (seed % 3);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Destello de impacto: separación RGB a media resolución + destello invertido en el punto
    if (this.impact.frames > 0) {
      const im = this.impact;
      const canvas = ctx.canvas;
      if (!this.buf) {
        this.buf = [0, 1].map(() => {
          const c = document.createElement("canvas");
          c.width = CANVAS_WIDTH / 2;
          c.height = CANVAS_HEIGHT / 2;
          return { c, x: c.getContext("2d") };
        });
      }
      const tints = ["#FF0000", "#00FFFF"];
      ctx.save();
      GFX.screenTransform(ctx);
      const off = 3 + im.strength * 3;
      this.buf.forEach((b, i) => {
        b.x.globalCompositeOperation = "source-over";
        b.x.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, b.c.width, b.c.height);
        b.x.globalCompositeOperation = "multiply";
        b.x.fillStyle = tints[i];
        b.x.fillRect(0, 0, b.c.width, b.c.height);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.32;
        ctx.drawImage(b.c, i === 0 ? off : -off, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      });
      // Destello invertido de alto contraste sólo en el primer fotograma
      if (im.frames >= 3 || (im.strength < 1 && im.frames >= 2)) {
        const s = toScreen(im.x, im.y);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "difference";
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(s.x, s.y, 18 + im.strength * 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      im.frames -= 1;
    }
  }
}

/* =====================================================================
   MEDIDOR DE ESTILO (combo de acción)
   ===================================================================== */
class StyleMeter {
  constructor() {
    this.reset();
  }

  reset() {
    this.points = 0;
    this.chain = 0;
    this.rank = 0;
    this.groundTime = 0;
    this.idle = 0;
    this.pulse = 0;
    this.shown = 0;
    this.best = 0;
  }

  rankFor(points) {
    let r = 0;
    for (let i = 0; i < STYLE_RANKS.length; i++) if (points >= STYLE_RANKS[i].min) r = i;
    return r;
  }

  /* Suma estilo por una acción. Devuelve true si subió de rango. */
  add(engine, amount, countsChain = true) {
    if (countsChain) this.chain += 1;
    this.best = Math.max(this.best, this.chain);
    this.points = Math.min(1100, this.points + amount * (1 + Math.min(this.chain, 20) * 0.06));
    this.pulse = 1;
    this.idle = 0;
    const r = this.rankFor(this.points);
    if (r > this.rank) {
      this.rank = r;
      const info = STYLE_RANKS[r];
      const p = engine.player;
      engine.fx.popup(p.x + p.w / 2, p.y - 40, info.jp, { sub: info.call, color: info.color, size: 24 + r * 3, tilt: -0.12, life: 0.55 });
      engine.sound.playComboRankUp(r);
      return true;
    }
    return false;
  }

  /* Daño recibido: la cadena se rompe y el estilo cae */
  hit() {
    this.chain = 0;
    this.points *= 0.4;
    this.rank = this.rankFor(this.points);
    this.pulse = 0.6;
  }

  update(dt, player) {
    this.idle += dt;
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 4);
    // Demasiado tiempo pisando suelo sin hacer nada estiloso: se rompe la cadena
    if (player.grounded && this.idle > 0.3) this.groundTime += dt;
    else if (!player.grounded) this.groundTime = 0;
    if (this.groundTime > 1.3 && this.chain > 0) this.chain = 0;
    const decay = this.idle > 1.6 ? 70 : 14;
    this.points = Math.max(0, this.points - decay * dt - (this.groundTime > 1.3 ? 60 * dt : 0));
    this.rank = Math.min(this.rank, this.rankFor(this.points));
    this.shown += (this.points - this.shown) * Math.min(1, dt * 10);
  }

  draw(ctx, time) {
    if (this.shown < 2 && this.chain === 0) return;
    const info = STYLE_RANKS[this.rank];
    const next = STYLE_RANKS[this.rank + 1];
    const frac = next ? clamp((this.shown - info.min) / (next.min - info.min), 0, 1) : 1;
    const x = CANVAS_WIDTH - 196;
    const y = 122;
    const beat = 1 + this.pulse * 0.16 + (this.rank >= 3 ? Math.sin(time * 12) * 0.02 : 0);
    ctx.save();
    ctx.globalAlpha = clamp(this.shown / 40 + (this.chain > 0 ? 0.6 : 0), 0, 1);
    // Panel en paralelogramo (tipografía y formas angulares)
    ctx.save();
    ctx.transform(1, 0, -0.28, 1, 0, 0);
    ctx.fillStyle = "rgba(11, 7, 22, 0.82)";
    ctx.fillRect(x + 40, y, 168, 58);
    ctx.fillStyle = info.color;
    ctx.fillRect(x + 40, y, 5, 58);
    // Barra hacia el siguiente rango
    ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
    ctx.fillRect(x + 100, y + 44, 100, 5);
    ctx.fillStyle = info.color;
    ctx.fillRect(x + 100, y + 44, Math.max(3, 100 * frac), 5);
    ctx.restore();

    // Letra de rango: late con cada acción
    ctx.save();
    ctx.translate(x + 66, y + 32);
    ctx.scale(beat, beat);
    ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${info.id.length > 1 ? 34 : 44}px ${ARCADE_FX.font}`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#0B0716";
    ctx.strokeText(info.id, 0, 0);
    ctx.fillStyle = info.color;
    ctx.fillText(info.id, 0, 0);
    ctx.restore();

    ctx.textAlign = "left";
    ctx.font = `900 12px ${ARCADE_FX.font}`;
    ctx.fillStyle = "#E2E8F0";
    ctx.fillText("STYLE", x + 92, y + 16);
    ctx.font = `900 16px ${ARCADE_FX.font}`;
    ctx.fillStyle = this.chain > 0 ? "#FFFFFF" : "#64748B";
    ctx.fillText(`×${this.chain} CHAIN`, x + 88, y + 35);
    ctx.restore();
  }
}
