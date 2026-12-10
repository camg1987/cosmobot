"use strict";
/* Holo-Banderas (checkpoints) y estructura de dos actos de los niveles largos (S11-S15).

   level.checkpoints = [{ x, y, act?, anyY?, label? }]
     · x, y : pie del mástil (y = suelo). Se activa al tocar su zona (o al cruzar su x si anyY).
   level.acts = ["Nombre del acto 1", "Nombre del acto 2"]

   Al activarse: onda de choque, campanas FM en escala Yo + koto sintético, popup katakana y se
   guarda engine.levelCheckpoint. Si CosmoBot pierde todos los núcleos, "Reintentar" reaparece aquí
   (engine.loadLevel(index, false, true)) y el modo restaura su estado con restoreCheckpoint(cp). */

const ACT_KANJI = ["第一幕", "第二幕", "第三幕"];

class CheckpointSystem {
  constructor() {
    this.flags = [];
    this.acts = null;
    this.act = 1;
    this.banner = 0;
    this.bannerDelay = 0;
  }

  reset(engine, level, skipIntro) {
    this.flags = (level.checkpoints || []).map((c, i) => ({ ...c, index: i, active: false, raise: 0, t: Math.random() * 6 }));
    this.acts = level.acts || null;
    this.act = 1;
    this.banner = 0;
    this.bannerDelay = this.acts ? (skipIntro ? 0.2 : engine.introDuration + 0.2) : 0;
  }

  /* Reaparición en una Holo-Bandera ya activada (tras Game Over) */
  restore(engine, cp) {
    for (const f of this.flags) {
      if (f.index <= cp.index) {
        f.active = true;
        f.raise = 1;
      }
    }
    this.act = cp.act || 2;
  }

  zoneOf(f) {
    return { x: f.x - 36, y: f.y - 210, w: 120, h: 220 };
  }

  update(dt, engine) {
    if (this.bannerDelay > 0) {
      this.bannerDelay -= dt;
      if (this.bannerDelay <= 0) this.banner = 2.6;
    } else if (this.banner > 0) {
      this.banner -= dt;
    }
    const p = engine.player;
    for (const f of this.flags) {
      f.t += dt;
      if (f.active) {
        f.raise = Math.min(1, f.raise + dt * 2.2);
        if (Math.random() < 0.12 && Math.abs(f.x - engine.cameraX - CANVAS_WIDTH / 2) < CANVAS_WIDTH) {
          engine.particles.emit(f.x + 30 + Math.random() * 50, f.y - 150 + Math.random() * 40, 1, {
            color: Math.random() < 0.5 ? "#FF2BD6" : "#00F0FF",
            speedMin: 10,
            speedMax: 40,
            angleMin: Math.PI * 1.3,
            angleMax: Math.PI * 1.7,
            gravity: -40,
            lifeMin: 0.5,
            lifeMax: 1
          });
        }
        continue;
      }
      const hit = f.anyY ? p.x + p.w / 2 >= f.x : rectsOverlap(p, this.zoneOf(f));
      if (hit) this.activate(engine, f);
    }
  }

  activate(engine, f) {
    const p = engine.player;
    f.active = true;
    const act = f.act || 2;
    const spawnY = f.anyY ? p.y : f.y - 64;
    engine.levelCheckpoint = {
      levelIndex: engine.currentLevelIndex,
      index: f.index,
      x: f.spawnX != null ? f.spawnX : f.x + 20,
      y: f.spawnY != null ? f.spawnY : spawnY,
      g: f.g || 1,
      act,
      camX: engine.cameraX,
      camY: engine.cameraY
    };
    for (const other of this.flags) if (other.index < f.index) other.active = true;
    const cx = f.anyY ? p.x + p.w / 2 : f.x + 40;
    const cy = f.anyY ? p.y + p.h / 2 : f.y - 110;
    engine.fx.shockwave(cx, cy, { radius: 220, color: "#FF2BD6", life: 0.32 });
    engine.fx.shockwave(cx, cy, { radius: 140, color: "#00F0FF", life: 0.25 });
    engine.fx.popup(cx, cy - 70, "チェックポイント!", { sub: "CHECKPOINT · HOLO-BANDERA", color: "#FF2BD6", size: 30, life: 0.9 });
    engine.particles.emit(cx, cy, 26, { color: "#FFE14D", speedMin: 80, speedMax: 260, shape: "geometric", gravity: -30 });
    engine.sound.playCheckpoint();
    engine.shakeImpulse(0, 1, 0.14);
    engine.style.add(engine, 60, false);
    // Reparación: recupera un núcleo al llegar a la bandera
    if (p.lives < p.maxLives) {
      p.lives += 1;
      engine.addFloatText(cx, cy - 120, "+1 NÚCLEO", "#34D399");
    }
    if (act > this.act) {
      this.act = act;
      this.banner = 2.8;
      this.bannerDelay = 0;
    }
    if (engine.mode && engine.mode.onCheckpoint) engine.mode.onCheckpoint(engine.levelCheckpoint);
  }

  /* Mástil holográfico con tela de neón (dibujado en el mundo, antes de los enemigos) */
  draw(ctx, camX, camY, time) {
    for (const f of this.flags) {
      const sx = f.x - camX;
      if (sx < -160 || sx > CANVAS_WIDTH + 160) continue;
      if (camY != null && (f.y < camY - 60 || f.y - 220 > camY + CANVAS_HEIGHT)) continue;
      const base = f.y;
      const poleH = 168;
      const top = base - poleH;
      const on = f.active;
      const col = on ? "#FF2BD6" : "#38BDF8";
      ctx.save();
      // Base / emisor
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(sx - 14, base - 12, 40, 12);
      ctx.fillStyle = on ? "#FFE14D" : "#475569";
      ctx.fillRect(sx - 10, base - 10, 32, 3);
      // Mástil
      const pole = ctx.createLinearGradient(sx, 0, sx + 8, 0);
      pole.addColorStop(0, "#CBD5E1");
      pole.addColorStop(1, "#475569");
      ctx.fillStyle = pole;
      ctx.fillRect(sx, top, 7, poleH);
      ctx.fillStyle = col;
      ctx.fillRect(sx + 2, top, 3, poleH);
      // Tela holográfica: ondea; inactiva = plegada abajo y parpadeante
      const raise = on ? f.raise : 0;
      const clothTop = top + 6 + (1 - raise) * 104;
      const cw = 86;
      const ch = 52;
      const flick = on ? 1 : 0.45 + 0.25 * Math.sin(time * 9 + f.x);
      ctx.globalAlpha = flick;
      ctx.beginPath();
      ctx.moveTo(sx + 7, clothTop);
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        ctx.lineTo(sx + 7 + u * cw, clothTop + Math.sin(time * 5 + u * 5 + f.t) * 5 * u);
      }
      for (let i = 8; i >= 0; i--) {
        const u = i / 8;
        ctx.lineTo(sx + 7 + u * cw, clothTop + ch + Math.sin(time * 5 + u * 5 + f.t + 0.6) * 5 * u);
      }
      ctx.closePath();
      const cloth = ctx.createLinearGradient(sx, clothTop, sx + cw, clothTop + ch);
      cloth.addColorStop(0, on ? "rgba(255, 43, 214, 0.85)" : "rgba(56, 189, 248, 0.45)");
      cloth.addColorStop(1, on ? "rgba(0, 240, 255, 0.7)" : "rgba(30, 64, 175, 0.35)");
      ctx.fillStyle = cloth;
      ctx.fill();
      ctx.strokeStyle = on ? "#FFE14D" : "rgba(125, 211, 252, 0.8)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Líneas de escaneo del holograma
      ctx.globalAlpha = flick * 0.35;
      ctx.fillStyle = "#FFFFFF";
      for (let yy = 4; yy < ch; yy += 6) ctx.fillRect(sx + 10, clothTop + yy + ((time * 30) % 6), cw - 8, 1);
      ctx.globalAlpha = flick;
      // Emblema katakana
      ctx.font = "900 15px 'Segoe UI', 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.fillStyle = on ? "#FFFFFF" : "#BAE6FD";
      ctx.textAlign = "center";
      ctx.fillText(on ? "セーブ" : "チェック", sx + 7 + cw / 2, clothTop + 24);
      ctx.font = "800 9px 'Segoe UI', sans-serif";
      ctx.fillText(on ? "ACTIVA" : "HOLO-BANDERA", sx + 7 + cw / 2, clothTop + 40);
      // Punta luminosa
      ctx.globalAlpha = 1;
      ctx.fillStyle = on ? "#FFE14D" : "#7DD3FC";
      ctx.beginPath();
      ctx.arc(sx + 3.5, top - 4, 5 + (on ? Math.sin(time * 6) * 1.5 : 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  addLights(L, camX) {
    for (const f of this.flags) {
      const sx = f.x + 40 - camX;
      if (sx < -300 || sx > CANVAS_WIDTH + 300) continue;
      L.add(sx, f.y - 120, f.active ? 200 : 120, f.active ? "#FF2BD6" : "#38BDF8", f.active ? 0.8 : 0.45, true);
    }
  }

  /* HUD: indicador del acto + cartel "第二幕 · ACTO 2" al cambiar de acto */
  drawHUD(ctx, engine) {
    if (!this.acts) return;
    const name = this.acts[this.act - 1] || "";
    ctx.save();
    // Chip compacto bajo el panel izquierdo
    const label = `${ACT_KANJI[this.act - 1] || ""} ACTO ${this.act}/${this.acts.length}`;
    ctx.font = "900 11px 'Segoe UI', 'Yu Gothic', sans-serif";
    const w = ctx.measureText(label).width + 22;
    const x = 18;
    const y = CANVAS_HEIGHT - 40;
    drawRoundedRect(ctx, x, y, w, 24, 8);
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.fill();
    ctx.strokeStyle = this.act > 1 ? "#FF2BD6" : "#00F0FF";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(label, x + 11, y + 16);
    // Holo-Banderas activadas
    if (this.flags.length) {
      let fx = x + w + 10;
      for (const f of this.flags) {
        ctx.fillStyle = f.active ? "#FF2BD6" : "rgba(148, 163, 184, 0.5)";
        ctx.fillRect(fx, y + 4, 3, 16);
        ctx.beginPath();
        ctx.moveTo(fx + 3, y + 4);
        ctx.lineTo(fx + 15, y + 8);
        ctx.lineTo(fx + 3, y + 12);
        ctx.closePath();
        ctx.fill();
        fx += 20;
      }
    }

    // Cartel grande del acto (2.6 s): entra deslizando, con kanji
    if (this.banner > 0 && engine.state === "playing") {
      const k = this.banner;
      const tIn = Math.min(1, (2.8 - k) / 0.25);
      const tOut = Math.min(1, k / 0.35);
      const a = Math.max(0, Math.min(tIn, tOut));
      const slide = (1 - tIn) * -160 + (1 - tOut) * 160;
      const cy = 210;
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
      ctx.fillRect(0, cy - 46, CANVAS_WIDTH, 92);
      ctx.fillStyle = this.act > 1 ? "#FF2BD6" : "#00F0FF";
      ctx.fillRect(0, cy - 46, CANVAS_WIDTH, 3);
      ctx.fillRect(0, cy + 43, CANVAS_WIDTH, 3);
      ctx.textAlign = "center";
      ctx.font = "900 44px 'Yu Gothic', 'Meiryo', 'Segoe UI', sans-serif";
      ctx.fillStyle = "rgba(255, 43, 214, 0.6)";
      ctx.fillText(ACT_KANJI[this.act - 1] || "", CANVAS_WIDTH / 2 - 250 + slide + 3, cy + 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(ACT_KANJI[this.act - 1] || "", CANVAS_WIDTH / 2 - 250 + slide, cy + 14);
      ctx.textAlign = "left";
      ctx.font = "900 26px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(`ACTO ${this.act}`, CANVAS_WIDTH / 2 - 150 - slide, cy - 6);
      ctx.font = "700 16px 'Segoe UI', sans-serif";
      ctx.fillStyle = this.act > 1 ? "#F9A8D4" : "#A5F3FC";
      ctx.fillText(name.toUpperCase(), CANVAS_WIDTH / 2 - 150 - slide, cy + 22);
    }
    ctx.restore();
  }
}
