"use strict";
/* Modos del segundo bloque (S11-S15). Cada nivel tiene 2 actos separados por una Holo-Bandera.

   · ShibuyaMode         (S11) lluvia, señales de neón temporales, puntos de impulso aéreo y dirigibles.
   · PendulumTempleMode  (S13) Núcleo Magnético + péndulos + pulso de gravedad automático cada 4 s.
   · CompositeMode       (S14, S15) reutiliza los modos existentes por zonas / actos
                         (espejo → tren en el S14; ritmo → gravedad → 8-bits → torre + jefe en el S15). */

const NEON_WORDS = ["ラーメン", "カラオケ", "ゲーム", "電脳", "渋谷", "夜市", "ネオン", "寿司", "未来", "電気"];
const NEON_COLORS = ["#FF2BD6", "#00F0FF", "#FFE14D", "#A78BFA", "#4ADE80"];

/* ===================== S11: SANTUARIO CIBERNÉTICO SHIBUYA ===================== */
class ShibuyaMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    const cfg = level.shibuya;
    this.cfg = cfg;
    this.t = 0;
    this.pads = (cfg.boostPads || []).map((b) => ({ ...b, r: b.r || 30, cd: 0, flash: 0 }));
    this.signs = engine.platforms.filter((p) => p.kind === "neon");
    this.signs.forEach((s, i) => {
      s.label = s.label || NEON_WORDS[i % NEON_WORDS.length];
      s.color = s.color || NEON_COLORS[i % NEON_COLORS.length];
      s.cycle = s.cycle || 3.2;
      s.duty = s.duty || 0.66;
      s.offset = s.offset != null ? s.offset : (i * 0.73) % s.cycle;
    });
    this.ships = engine.platforms.filter((p) => p.airship);
    this.rain = [];
    for (let i = 0; i < 120; i++) {
      this.rain.push({ x: Math.random() * CANVAS_WIDTH, y: Math.random() * CANVAS_HEIGHT, len: 10 + Math.random() * 16, speed: 700 + Math.random() * 500 });
    }
    this.lightning = 0;
    this.speedLines = 0;
  }

  inAct2() {
    return this.engine.player.x > this.cfg.act2X;
  }

  checkPit() {
    const p = this.engine.player;
    return p.y > this.level.pitY || (p.x > this.cfg.act2X && p.y > this.cfg.act2PitY);
  }

  getPlayerMods() {
    // Acto 2: saltos de alta velocidad entre dirigibles
    return this.inAct2() ? { maxSpeedMul: 1.22, accelMul: 1.25 } : null;
  }

  energyLabel() {
    return this.inAct2() ? "LÁSER PLANTAR · SALTA ENTRE DIRIGIBLES" : null;
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    this.t += dt;
    // Señales holográficas: plataformas temporales con aviso de parpadeo
    for (const s of this.signs) {
      const ph = ((this.t + s.offset) % s.cycle) / s.cycle;
      const on = ph < s.duty;
      s.warn = on && ph > s.duty - 0.55 / s.cycle;
      if (on && s.active === false && rectsOverlap(p, s)) continue;
      s.active = on;
    }
    // Puntos de impulso aéreo (anillos de neón): lanzan hacia arriba y recargan el planeo
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    for (const pad of this.pads) {
      if (pad.cd > 0) pad.cd -= dt;
      if (pad.flash > 0) pad.flash -= dt;
      if (pad.cd <= 0 && Math.hypot(pcx - pad.x, pcy - pad.y) < pad.r + 14) {
        pad.cd = 0.9;
        pad.flash = 0.35;
        p.vy = -(pad.power || 760);
        if (pad.push) p.vx = pad.push;
        p.grounded = false;
        p.standingPlatform = null;
        p.isHovering = false;
        p.hoverEnergy = p.hoverEnergyMax;
        p.hoverDepleted = false;
        p.hasReleasedJumpSinceTakeoff = false;
        e.fx.popup(pad.x, pad.y - 30, "ブースト!", { sub: "BOOST!", color: "#00F0FF", size: 22, tilt: -0.1 });
        e.fx.shockwave(pad.x, pad.y, { radius: 90, color: "#00F0FF" });
        e.sound.playTurbo();
        e.style.add(e, 20);
      }
    }
    // Acto 2: líneas de velocidad suaves al correr
    this.speedLines = this.inAct2() && Math.abs(p.vx) > 200 ? 0.35 : 0;
    // Relámpago ocasional
    if (this.lightning > 0) this.lightning -= dt;
    else if (Math.random() < dt * 0.06) this.lightning = 0.22;
  }

  addLights(L) {
    const camX = this.engine.cameraX;
    for (const s of this.signs) {
      if (s.active === false) continue;
      const sx = s.x + s.w / 2 - camX;
      if (sx < -200 || sx > CANVAS_WIDTH + 200) continue;
      L.add(sx, s.y + 30, 150, s.color, 0.6, true);
    }
    for (const pad of this.pads) {
      const sx = pad.x - camX;
      if (sx < -200 || sx > CANVAS_WIDTH + 200) continue;
      L.add(sx, pad.y, 110, "#00F0FF", 0.5 + pad.flash, true);
    }
  }

  drawBackground(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const camY = e.cameraY;
    const t = e.elapsedTime;
    const maxCamY = Math.max(0, (this.level.worldHeight || CANVAS_HEIGHT) - CANVAS_HEIGHT);
    const climb = maxCamY - camY; // cuánto hemos subido
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "#07021A");
    g.addColorStop(0.55, "#1E0A3C");
    g.addColorStop(1, "#4A0F4F");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Halo de la luna tras la lluvia
    const mg = ctx.createRadialGradient(CANVAS_WIDTH * 0.78, 120, 10, CANVAS_WIDTH * 0.78, 120, 220);
    mg.addColorStop(0, "rgba(255, 180, 230, 0.55)");
    mg.addColorStop(1, "rgba(255, 43, 214, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Dos capas de rascacielos con parallax (horizontal y vertical)
    const layers = [
      { par: 0.1, col: "#140A2E", win: "rgba(255, 214, 102, 0.16)", hMin: 220, hVar: 260, wB: 120, drop: 0.12 },
      { par: 0.24, col: "#21103F", win: "rgba(0, 240, 255, 0.2)", hMin: 150, hVar: 240, wB: 150, drop: 0.3 }
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const period = L.wB * 12;
      const off = ((camX * L.par) % period + period) % period;
      const baseY = CANVAS_HEIGHT + 40 + climb * L.drop;
      for (let i = -1; i < 13; i++) {
        const idx = ((i + Math.floor((camX * L.par) / period) * 12) % 12 + 12) % 12;
        const bx = i * L.wB - off % L.wB;
        const bh = L.hMin + ((idx * 97 + li * 53) % L.hVar);
        const bw = L.wB - 14;
        const top = baseY - bh;
        if (top > CANVAS_HEIGHT) continue;
        ctx.fillStyle = L.col;
        ctx.fillRect(bx, top, bw, bh);
        // Ventanas en franjas (barato: una franja por planta)
        ctx.fillStyle = L.win;
        for (let yy = top + 12; yy < Math.min(CANVAS_HEIGHT, baseY) - 8; yy += 18) {
          if ((yy + idx * 7) % 54 < 18) continue;
          ctx.fillRect(bx + 8, yy, bw - 16, 5);
        }
        // Letrero vertical de katakana en la capa cercana
        if (li === 1 && idx % 3 === 0) {
          const word = NEON_WORDS[idx % NEON_WORDS.length];
          const col = NEON_COLORS[idx % NEON_COLORS.length];
          const flick = Math.sin(t * 7 + idx) > -0.85 ? 1 : 0.3;
          ctx.globalAlpha = 0.75 * flick;
          ctx.fillStyle = "rgba(2, 6, 23, 0.8)";
          ctx.fillRect(bx + bw - 26, top + 20, 22, word.length * 20 + 10);
          ctx.fillStyle = col;
          ctx.font = "900 16px 'Yu Gothic', 'Meiryo', sans-serif";
          ctx.textAlign = "center";
          for (let c = 0; c < word.length; c++) ctx.fillText(word[c], bx + bw - 15, top + 40 + c * 20);
          ctx.globalAlpha = 1;
        }
      }
    }
    // Neblina de lluvia sobre la ciudad
    const haze = ctx.createLinearGradient(0, CANVAS_HEIGHT * 0.5, 0, CANVAS_HEIGHT);
    haze.addColorStop(0, "rgba(255, 43, 214, 0)");
    haze.addColorStop(1, "rgba(255, 43, 214, 0.16)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    return true;
  }

  drawAirship(ctx, s, sx, t) {
    const cx = sx + s.w / 2;
    const cy = s.y + s.h + 44;
    // Casco
    ctx.fillStyle = "#1E1B4B";
    ctx.beginPath();
    ctx.ellipse(cx, cy, s.w / 2 + 34, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(167, 139, 250, 0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Pantalla publicitaria con texto desplazándose
    const sw = s.w * 0.78;
    const shx = cx - sw / 2;
    const shy = cy - 20;
    ctx.fillStyle = "#020617";
    ctx.fillRect(shx, shy, sw, 30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(shx, shy, sw, 30);
    ctx.clip();
    ctx.font = "900 18px 'Yu Gothic', 'Meiryo', sans-serif";
    ctx.fillStyle = s.adColor || "#FF2BD6";
    const text = s.ad || "ネオ東京 · COSMO COLA · 電脳 ";
    const tw = ctx.measureText(text).width;
    const scroll = (t * 60 + s.baseX) % tw;
    ctx.fillText(text, shx - scroll, shy + 22);
    ctx.fillText(text, shx - scroll + tw, shy + 22);
    ctx.restore();
    // Góndola y hélice
    ctx.fillStyle = "#312E81";
    ctx.fillRect(cx - 30, cy + 34, 60, 16);
    const pr = Math.sin(t * 40) * 16;
    ctx.fillStyle = "#94A3B8";
    ctx.fillRect(sx - 40, cy - 2 - pr / 2, 6, Math.abs(pr) + 4);
    // Luces de navegación
    ctx.fillStyle = Math.sin(t * 4 + s.baseX) > 0 ? "#F43F5E" : "#7F1D1D";
    ctx.fillRect(sx - 30, cy - 4, 6, 6);
    ctx.fillStyle = Math.sin(t * 4 + s.baseX + 1.5) > 0 ? "#4ADE80" : "#14532D";
    ctx.fillRect(sx + s.w + 24, cy - 4, 6, 6);
    // Cubierta (la plataforma)
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(sx, s.y, s.w, s.h);
    ctx.fillStyle = "#FF2BD6";
    ctx.fillRect(sx, s.y, s.w, 3);
    ctx.fillStyle = "#475569";
    for (let x = sx + 10; x < sx + s.w - 6; x += 26) ctx.fillRect(x, s.y + 6, 14, s.h - 10);
  }

  drawSign(ctx, s, sx, t) {
    const on = s.active !== false;
    const flicker = s.warn ? (Math.sin(t * 40) > 0 ? 1 : 0.25) : 1;
    const bodyH = 46;
    ctx.save();
    // Soportes
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(sx + 14, s.y + s.h, 5, bodyH);
    ctx.fillRect(sx + s.w - 19, s.y + s.h, 5, bodyH);
    // Cuerpo del letrero
    ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
    ctx.fillRect(sx, s.y + s.h, s.w, bodyH);
    ctx.globalAlpha = on ? flicker : 0.28;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx + 2, s.y + s.h + 2, s.w - 4, bodyH - 4);
    ctx.font = "900 22px 'Yu Gothic', 'Meiryo', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = s.color;
    ctx.fillText(s.label, sx + s.w / 2, s.y + s.h + 32);
    // Superficie holográfica pisable
    if (on) {
      const g = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(1, s.color);
      ctx.fillStyle = g;
      ctx.fillRect(sx, s.y, s.w, s.h);
    } else {
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(sx, s.y, s.w, s.h);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const camY = e.cameraY;
    const t = e.elapsedTime;
    for (const s of this.ships) {
      const sx = s.x - camX;
      if (sx + s.w < -120 || sx > CANVAS_WIDTH + 120 || s.y > camY + CANVAS_HEIGHT + 80 || s.y < camY - 140) continue;
      this.drawAirship(ctx, s, sx, t);
    }
    for (const s of this.signs) {
      const sx = s.x - camX;
      if (sx + s.w < -40 || sx > CANVAS_WIDTH + 40 || s.y > camY + CANVAS_HEIGHT + 40 || s.y < camY - 100) continue;
      this.drawSign(ctx, s, sx, t);
    }
    for (const pad of this.pads) {
      const sx = pad.x - camX;
      if (sx < -60 || sx > CANVAS_WIDTH + 60 || pad.y < camY - 60 || pad.y > camY + CANVAS_HEIGHT + 60) continue;
      const ready = pad.cd <= 0;
      ctx.save();
      ctx.globalAlpha = ready ? 1 : 0.35;
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 3 + pad.flash * 10;
      ctx.beginPath();
      ctx.arc(sx, pad.y, pad.r + Math.sin(t * 6 + pad.x) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#FF2BD6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, pad.y, pad.r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#E0F2FE";
      ctx.font = "900 18px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("昇", sx, pad.y + 6);
      ctx.restore();
    }
  }

  /* Lluvia en espacio de pantalla (una sola ruta de trazos) + relámpago */
  postProcess(ctx) {
    const e = this.engine;
    const t = e.elapsedTime;
    const camX = e.cameraX;
    const camY = e.cameraY;
    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.32)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const d of this.rain) {
      const x = (((d.x - camX * 0.6 - t * 120) % CANVAS_WIDTH) + CANVAS_WIDTH) % CANVAS_WIDTH;
      const y = (((d.y + t * d.speed - camY * 0.6) % CANVAS_HEIGHT) + CANVAS_HEIGHT) % CANVAS_HEIGHT;
      ctx.moveTo(x, y);
      ctx.lineTo(x - d.len * 0.25, y + d.len);
    }
    ctx.stroke();
    if (this.lightning > 0) {
      ctx.fillStyle = `rgba(233, 213, 255, ${this.lightning * 0.9})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    const e = this.engine;
    const p = e.player;
    const x = CANVAS_WIDTH - 300;
    const y = 70;
    const act2 = this.inAct2();
    drawModePanel(ctx, x, y, 286, 38, act2 ? "#FF2BD6" : "#00F0FF");
    ctx.save();
    ctx.font = "800 12px 'Segoe UI', 'Yu Gothic', sans-serif";
    ctx.fillStyle = act2 ? "#F9A8D4" : "#67E8F9";
    if (act2) {
      const prog = clamp((p.x - this.cfg.act2X) / (this.level.goal.x - this.cfg.act2X), 0, 1);
      ctx.fillText(`≫ DIRIGIBLES · ${Math.round(prog * 100)}% · 高速`, x + 12, y + 17);
    } else {
      const h = Math.max(0, Math.round((this.level.worldHeight - (p.y + p.h)) / 4));
      ctx.fillText(`↑ ALTURA ${h} m · 渋谷`, x + 12, y + 17);
    }
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(act2 ? "Anillos 昇 = impulso aéreo · velocidad ×1.2" : "Los letreros de neón se apagan: ¡salta al parpadear!", x + 12, y + 31);
    ctx.restore();
  }
}

/* ===================== S13: TEMPLO DEL PÉNDULO Y LA GRAVEDAD DUAL ===================== */
class PendulumTempleMode extends MagnetMode {
  constructor(engine, level) {
    super(engine, level);
    const cfg = level.temple;
    this.tcfg = cfg;
    this.pendulums = (cfg.pendulums || []).map((p) => ({ ...p, a: 0, box: { x: 0, y: 0, w: 40, h: 40 } }));
    this.pulseTimer = cfg.period;
    this.pulseFx = 0;
    this.tt = 0;
    this.beepCd = 0;
  }

  inAct2() {
    return this.engine.player.x >= this.tcfg.autoFlipFrom;
  }

  checkPit() {
    const p = this.engine.player;
    if (super.checkPit()) return true;
    // Corredor del acto 2: salirse por un hueco del suelo o del techo
    if (p.x >= this.tcfg.autoFlipFrom) return p.y > this.tcfg.corridorBottom || p.y < this.tcfg.corridorTop;
    return false;
  }

  onAbility() {
    if (this.inAct2()) {
      const p = this.engine.player;
      this.engine.addFloatText(p.x + p.w / 2, p.y - 20, "PULSO AUTOMÁTICO · ¡SIGUE EL RITMO!", "#FDE68A");
      this.engine.sound.playShopError();
      return;
    }
    super.onAbility();
  }

  restoreCheckpoint() {
    this.pulseTimer = this.tcfg.period;
  }

  getHazards() {
    const list = [];
    for (const pd of this.pendulums) list.push(pd.box);
    return list;
  }

  preUpdate(dt) {
    super.preUpdate(dt);
    const e = this.engine;
    if (e.state !== "playing") return;
    this.tt += dt;
    for (const pd of this.pendulums) {
      pd.a = Math.sin(this.tt * (pd.speed || 1.6) + (pd.phase || 0)) * (pd.amp || 0.9);
      const bx = pd.x + Math.sin(pd.a) * pd.len;
      const by = pd.y + Math.cos(pd.a) * pd.len * (pd.up ? -1 : 1);
      pd.box.x = bx - 20;
      pd.box.y = by - 20;
    }
    if (this.pulseFx > 0) this.pulseFx -= dt;
    if (!this.inAct2()) return;
    // Pulso de gravedad cada 4 s con cuenta atrás audible
    this.pulseTimer -= dt;
    this.beepCd -= dt;
    if (this.pulseTimer < 1 && this.beepCd <= 0) {
      this.beepCd = 0.33;
      e.sound.playTone(this.pulseTimer < 0.34 ? 1320 : 990, 0.05, "square", 0.06);
    }
    if (this.pulseTimer <= 0) {
      this.pulseTimer += this.tcfg.period;
      this.beepCd = 0;
      this.flip();
      this.pulseFx = 0.35;
      const p = e.player;
      e.fx.shockwave(p.x + p.w / 2, p.y + p.h / 2, { radius: 160, color: p.gravityDir > 0 ? "#38BDF8" : "#F43F5E" });
      e.fx.popup(p.x + p.w / 2, p.y - 30 * p.gravityDir, "反転!", { sub: "HANTEN!", color: "#FDE68A", size: 22 });
      e.style.add(e, 10, false);
    }
  }

  drawWorldBack(ctx) {
    super.drawWorldBack(ctx);
    const e = this.engine;
    const camX = e.cameraX;
    const camY = e.cameraY;
    for (const pd of this.pendulums) {
      const sx = pd.x - camX;
      if (sx < -pd.len - 60 || sx > CANVAS_WIDTH + pd.len + 60 || pd.y > camY + CANVAS_HEIGHT + pd.len || pd.y < camY - pd.len - 60) continue;
      const bx = pd.box.x + 20 - camX;
      const by = pd.box.y + 20;
      ctx.save();
      ctx.strokeStyle = "#A8A29E";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, pd.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#44403C";
      ctx.fillRect(sx - 12, pd.y - (pd.up ? -2 : 8), 24, 8);
      // Bola de pinchos de neón
      ctx.fillStyle = "#1C1917";
      ctx.beginPath();
      ctx.arc(bx, by, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 2;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + pd.a;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ang) * 18, by + Math.sin(ang) * 18);
        ctx.lineTo(bx + Math.cos(ang) * 28, by + Math.sin(ang) * 28);
        ctx.stroke();
      }
      ctx.fillStyle = "#FDE68A";
      ctx.font = "900 15px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("振", bx, by + 5);
      ctx.restore();
    }
  }

  addLights(L) {
    const camX = this.engine.cameraX;
    for (const pd of this.pendulums) {
      const sx = pd.box.x + 20 - camX;
      if (sx > -200 && sx < CANVAS_WIDTH + 200) L.add(sx, pd.box.y + 20, 90, "#F59E0B", 0.5, true);
    }
  }

  postProcess(ctx) {
    if (this.pulseFx <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(253, 230, 138, ${this.pulseFx * 0.35})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.restore();
  }

  drawHUD(ctx) {
    super.drawHUD(ctx);
    if (!this.inAct2()) return;
    const x = CANVAS_WIDTH / 2 - 143;
    const y = CANVAS_HEIGHT - 76;
    drawModePanel(ctx, x, y, 286, 26, "#FDE68A");
    ctx.save();
    const k = clamp(this.pulseTimer / this.tcfg.period, 0, 1);
    ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
    ctx.fillRect(x + 110, y + 10, 160, 7);
    ctx.fillStyle = k < 0.25 ? "#F43F5E" : "#FDE68A";
    ctx.fillRect(x + 110, y + 10, 160 * k, 7);
    ctx.font = "800 11px 'Segoe UI', 'Yu Gothic', sans-serif";
    ctx.fillStyle = "#FDE68A";
    ctx.fillText(`PULSO 反転 ${this.pulseTimer.toFixed(1)} s`, x + 10, y + 18);
    ctx.restore();
  }
}

/* ===================== MODO COMPUESTO POR ZONAS / ACTOS (S14, S15) ===================== */
function createSubMode(engine, level, type) {
  switch (type) {
    case "beat":
      return new BeatMode(engine, level);
    case "magnet":
      return new MagnetMode(engine, level);
    case "mirror":
      return new MirrorMode(engine, level);
    case "train":
      return new TrainMode(engine, level);
    default:
      return null;
  }
}

class CompositeMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.cfg = level.composite;
    this.subs = {};
    for (const z of this.cfg.zones) {
      if (z.mode && !z.lazy && !this.subs[z.mode]) this.subs[z.mode] = createSubMode(engine, level, z.mode);
    }
    this.zone = null;
    this.sub = null;
    this.forced = null; // sub-modo impuesto por la fase del jefe
    this.boss = null;
    this.bossDone = false;
    this.arenaSealed = false;
    this.lasers = (level.dimLasers || []).map((l) => ({ ...l }));
    this.autoFlip = 0;
    this.flipWarn = 0;
    this.pickZone(true);
  }

  /* Propiedades que leen el motor y la base: siguen al sub-modo activo */
  get controlsPlayer() {
    return this.sub ? this.sub.controlsPlayer : false;
  }
  set controlsPlayer(v) {}
  get magnetBonus() {
    return this.sub ? this.sub.magnetBonus || 0 : 0;
  }
  set magnetBonus(v) {}
  get speedLines() {
    return this.zone && this.zone.speedLines ? this.zone.speedLines : 0;
  }
  get noForeground() {
    return Boolean(this.zone && this.zone.noForeground);
  }

  subOf(type) {
    if (!type) return null;
    if (!this.subs[type]) this.subs[type] = createSubMode(this.engine, this.level, type);
    return this.subs[type];
  }

  findZone() {
    const p = this.engine.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    for (const z of this.cfg.zones) {
      if (cx < z.from || cx >= z.to) continue;
      if (z.maxY != null && cy > z.maxY) continue;
      if (z.minY != null && cy < z.minY) continue;
      return z;
    }
    return this.cfg.zones[0];
  }

  /* Al salir de una zona se deshacen sus efectos (gravedad, dimensión) */
  leaveSub(sub) {
    const e = this.engine;
    if (!sub) return;
    if (sub instanceof MagnetMode && e.player.gravityDir < 0) sub.flip();
    if (sub instanceof MirrorMode && sub.dim !== "hd") {
      sub.dim = "hd";
      sub.applyDim();
    }
    if (sub instanceof BeatMode) e.player.trailBoost = false;
  }

  pickZone(initial = false) {
    const e = this.engine;
    const z = this.findZone();
    const type = this.forced || z.mode || null;
    const next = this.subOf(type);
    if (z === this.zone && next === this.sub) return;
    if (next !== this.sub) this.leaveSub(this.sub);
    const changedZone = z !== this.zone;
    this.zone = z;
    this.sub = next;
    if (z.mood && !this.forced && e.sound.currentMood !== z.mood) e.sound.setMood(z.mood);
    if (changedZone && !initial && z.label) {
      const p = e.player;
      e.fx.popup(p.x + p.w / 2, p.y - 60, z.kana || "ゾーン!", { sub: z.label, color: z.color || "#00F0FF", size: 26, life: 0.9 });
      e.addFloatText(p.x + p.w / 2, p.y - 96, z.hint || "", "#E2E8F0");
      e.sound.playComboRankUp(1);
    }
  }

  restoreCheckpoint() {
    this.pickZone(true);
  }

  introUpdate(dt) {
    if (this.sub) this.sub.introUpdate(dt);
  }

  preUpdate(dt) {
    const e = this.engine;
    this.pickZone();
    if (this.sub) this.sub.preUpdate(dt);
    if (e.state !== "playing") return;
    if (this.cfg.boss) this.updateBoss(dt);
  }

  postPlayerUpdate(dt) {
    if (this.sub) this.sub.postPlayerUpdate(dt);
  }

  postUpdate(dt) {
    if (this.sub) this.sub.postUpdate(dt);
  }

  onAbility() {
    const e = this.engine;
    if (this.boss && this.boss.alive && this.boss.phase >= 2) {
      // El Overlord bloquea el cartucho y la gravedad: la arena decide
      e.addFloatText(e.player.x + e.player.w / 2, e.player.y - 20, "¡EL OVERLORD CONTROLA LA ARENA!", "#FCA5A5");
      e.sound.playShopError();
      return;
    }
    if (this.sub) this.sub.onAbility();
    else e.sound.playShopError();
  }

  getPlayerMods() {
    return this.sub ? this.sub.getPlayerMods() : null;
  }

  getHazards() {
    const list = (this.sub && this.sub.getHazards()) || [];
    const out = list.slice();
    const mirror = this.subs.mirror;
    const dim = mirror ? mirror.dim : "hd";
    for (const l of this.lasers) if (l.dim === dim) out.push(l);
    return out;
  }

  checkPit() {
    return this.sub ? this.sub.checkPit() : super.checkPit();
  }

  respawnAfterFall() {
    return this.sub ? this.sub.respawnAfterFall() : false;
  }

  isGoalLocked() {
    return Boolean(this.cfg.boss) && !this.bossDone;
  }

  energyLabel() {
    return this.sub ? this.sub.energyLabel() : null;
  }

  /* Los bloques magnéticos viven en el sub-modo de gravedad aunque estés en otra zona */
  getThrowables() {
    const mag = this.subs.magnet || this.subs.temple;
    return mag ? mag.getThrowables() : null;
  }

  contextAction() {
    if (this.boss && this.boss.alive && this.boss.phase >= 2) return null;
    return this.sub ? this.sub.contextAction() : null;
  }

  drawBackground(ctx) {
    const z = this.zone;
    if (!z) return false;
    if (z.bg === "sub") return this.sub ? this.sub.drawBackground(ctx) : false;
    if (z.bg && NEO_BACKGROUNDS[z.bg]) {
      NEO_BACKGROUNDS[z.bg](ctx, this.engine, this);
      return true;
    }
    return false;
  }

  drawWorldBack(ctx) {
    for (const k in this.subs) if (this.subs[k]) this.subs[k].drawWorldBack(ctx);
  }

  drawWorldFront(ctx) {
    for (const k in this.subs) if (this.subs[k]) this.subs[k].drawWorldFront(ctx);
    this.drawDimLasers(ctx);
  }

  drawWorldTop(ctx) {
    if (this.sub) this.sub.drawWorldTop(ctx);
  }

  postProcess(ctx) {
    if (this.sub) this.sub.postProcess(ctx);
    if (this.flipWarn > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${this.flipWarn * 0.3})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    }
  }

  addLights(L) {
    for (const k in this.subs) if (this.subs[k] && this.subs[k].addLights) this.subs[k].addLights(L);
  }

  drawHUD(ctx) {
    if (this.sub) this.sub.drawHUD(ctx);
    if (this.boss && this.boss.alive && !this.boss.entering) {
      const col = this.boss.phase === 1 ? "#00F0FF" : this.boss.phase === 2 ? "#4ADE80" : "#F43F5E";
      const hint = this.boss.phase === 1 ? "FASE 1 · HD + RITMO" : this.boss.phase === 2 ? "FASE 2 · 8-BITS" : `FASE 3 · GRAVEDAD (${Math.max(0, this.autoFlip).toFixed(1)} s)`;
      drawBossBar(ctx, this.cfg.boss.title || "覇王 OVERLORD GLITCH", hint, this.boss.hp, this.boss.maxHp, col, 3);
    }
  }

  /* Muros láser dimensionales (S14 acto 1): sólo existen en una dimensión */
  drawDimLasers(ctx) {
    if (!this.lasers.length) return;
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    const mirror = this.subs.mirror;
    const dim = mirror ? mirror.dim : "hd";
    for (const l of this.lasers) {
      const sx = l.x - camX;
      if (sx + l.w < -20 || sx > CANVAS_WIDTH + 20) continue;
      const on = l.dim === dim;
      ctx.save();
      if (on) {
        ctx.fillStyle = "rgba(244, 63, 94, 0.25)";
        ctx.fillRect(sx - 6, l.y, l.w + 12, l.h);
        ctx.strokeStyle = "#F43F5E";
        ctx.lineWidth = 2;
        for (let yy = l.y + 6; yy < l.y + l.h; yy += 14) {
          const jit = Math.sin(t * 30 + yy) * 1.5;
          ctx.beginPath();
          ctx.moveTo(sx, yy + jit);
          ctx.lineTo(sx + l.w, yy - jit);
          ctx.stroke();
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(sx + l.w / 2 - 1, l.y, 2, l.h);
      } else {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(sx, l.y, l.w, l.h);
        ctx.setLineDash([]);
      }
      // Emisores
      ctx.fillStyle = "#334155";
      ctx.fillRect(sx - 8, l.y - 10, l.w + 16, 10);
      ctx.fillRect(sx - 8, l.y + l.h, l.w + 16, 10);
      ctx.fillStyle = l.dim === "hd" ? "#A78BFA" : "#4ADE80";
      ctx.fillRect(sx - 4, l.y - 6, l.w + 8, 3);
      ctx.restore();
    }
  }

  /* Cámara fija de arena: encuadra toda la sala del jefe (1360 × 560) */
  updateCamera(dt) {
    const b = this.cfg.boss;
    if (!b) return false;
    const e = this.engine;
    const p = e.player;
    const a = b.arena;
    const inArena = p.x + p.w / 2 > a.x && p.y < a.y + a.h + 30;
    if (!inArena) return false;
    const k = Math.min(1, dt * 5);
    const tx = clamp(p.x + p.w / 2 - CANVAS_WIDTH / 2, a.x - 30, a.x + a.w + 30 - CANVAS_WIDTH);
    const ty = a.y + a.h / 2 - CANVAS_HEIGHT / 2 + 20;
    e.cameraX += (tx - e.cameraX) * k;
    e.cameraY += (ty - e.cameraY) * k;
    e.cameraZoom += (1 - e.cameraZoom) * k;
    return true;
  }

  /* ---------------- Jefe final (S15) ---------------- */
  updateBoss(dt) {
    const e = this.engine;
    const cfg = this.cfg.boss;
    const p = e.player;
    const a = cfg.arena;
    // Dentro de la arena: ya sobre su suelo y fuera del hueco de entrada, o bien por encima
    // del hueco (la corriente ascendente de la entrada sube a CosmoBot 80+ px sobre el suelo).
    // Así el sello nunca aparece encima de CosmoBot mientras aún está subiendo.
    const feet = p.y + p.h;
    const sealRight = cfg.seal ? cfg.seal.x + cfg.seal.w : a.x;
    const inArena = p.x + p.w / 2 > a.x && feet < a.y + a.h + 10 && (p.x >= sealRight || feet < a.y + a.h - 30);
    if (!this.boss && !this.bossDone && inArena) {
      this.boss = new OverlordGlitch(cfg);
      e.enemies.push(this.boss);
      // Sella la entrada de la arena
      if (cfg.seal) {
        const s = cfg.seal;
        e.platforms.push({ x: s.x, y: s.y, w: s.w, h: s.h, kind: "solid", baseX: s.x, baseY: s.y, deltaX: 0, deltaY: 0, timer: 0, active: true, fragileState: "idle", fragileTimer: 0, noRespawn: true });
      }
      this.arenaSealed = true;
      e.sound.setMood("beat");
      e.sound.playAlarm();
      e.fx.popup(a.x + a.w / 2, a.y + 120, "覇王降臨!", { sub: cfg.title ? cfg.title.replace(/^\S+ /, "") : "OVERLORD GLITCH", color: "#FF2BD6", size: 40, life: 1.2 });
      e.shakeImpulse(0, 1, 0.35);
    }
    if (this.boss && this.boss.alive && this.boss.phase === 3 && !this.boss.entering) {
      // Fase 3: pulso de gravedad automático cada 4 s
      this.autoFlip -= dt;
      this.flipWarn = this.autoFlip < 0.6 ? 0.6 - this.autoFlip : 0;
      if (this.autoFlip <= 0) {
        this.autoFlip = 4;
        const mag = this.subOf("magnet");
        mag.flip();
        e.fx.shockwave(p.x + p.w / 2, p.y + p.h / 2, { radius: 150, color: "#F43F5E" });
        e.fx.popup(p.x + p.w / 2, p.y - 30, "反転!", { sub: "HANTEN!", color: "#FDE68A", size: 22 });
      }
    } else {
      this.flipWarn = 0;
    }
  }

  onBossPhase(phase) {
    const e = this.engine;
    if (phase === 2) {
      // Cambio de dimensión: la arena entra en 8-BITS y la música acelera con voz chiptune
      this.forced = "mirror";
      this.pickZone(true);
      const m = this.subOf("mirror");
      m.dim = "retro";
      m.applyDim();
      e.sound.setMood("overlord");
      e.sound.altVoice = true;
    } else if (phase === 3) {
      const m = this.subOf("mirror");
      m.dim = "hd";
      m.applyDim();
      this.forced = "magnet";
      this.pickZone(true);
      this.autoFlip = 2.5;
      e.sound.altVoice = false;
      e.sound.setMood("shinkansen");
    }
  }

  onBossDefeated() {
    const e = this.engine;
    this.bossDone = true;
    this.forced = null;
    const mag = this.subs.magnet;
    if (mag && e.player.gravityDir < 0) mag.flip();
    const m = this.subs.mirror;
    if (m && m.dim !== "hd") {
      m.dim = "hd";
      m.applyDim();
    }
    e.sound.altVoice = false;
    e.sound.setMood("neotokyo");
    this.flipWarn = 0;
    this.pickZone(true);
    e.addFloatText(this.level.goal.x + 27, this.level.goal.y - 120, "¡PORTAL FINAL DESBLOQUEADO!", PALETTE.neonBlue);
  }
}

/* Fondos propios del modo compuesto */
const NEO_BACKGROUNDS = {
  /* Interior del Shinkansen-09: ventanas con la ciudad pasando a 500 km/h */
  "shinkansen-interior"(ctx, e, mode) {
    const camX = e.cameraX;
    const t = e.elapsedTime;
    const retro = !Renderer25D.enabled;
    ctx.fillStyle = retro ? "#1E293B" : "#E2E8F0";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Banda de ventanas (exterior nocturno muy rápido)
    const wy = 250;
    const wh = 150;
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, "#0B0420");
    sky.addColorStop(1, "#4A0F4F");
    ctx.fillStyle = sky;
    ctx.fillRect(0, wy, CANVAS_WIDTH, wh);
    const fast = t * 2200 + camX;
    ctx.fillStyle = "rgba(255, 214, 102, 0.6)";
    for (let i = 0; i < 18; i++) {
      const x = ((i * 157 - fast * (0.4 + (i % 3) * 0.2)) % (CANVAS_WIDTH + 200) + CANVAS_WIDTH + 200) % (CANVAS_WIDTH + 200) - 100;
      ctx.fillRect(x, wy + 40 + (i % 5) * 18, 60 + (i % 4) * 30, 3);
    }
    ctx.fillStyle = "rgba(255, 43, 214, 0.55)";
    for (let i = 0; i < 6; i++) {
      const x = ((i * 311 - fast * 0.25) % (CANVAS_WIDTH + 300) + CANVAS_WIDTH + 300) % (CANVAS_WIDTH + 300) - 150;
      ctx.fillRect(x, wy + 100, 140, 40 - (i % 3) * 10);
    }
    // Marcos de ventana (se mueven con el tren = con la cámara)
    const step = 260;
    const off = ((camX % step) + step) % step;
    ctx.fillStyle = retro ? "#334155" : "#CBD5E1";
    for (let x = -off; x < CANVAS_WIDTH + step; x += step) ctx.fillRect(x, wy - 6, 46, wh + 12);
    // Portaequipajes y pasamanos
    ctx.fillStyle = retro ? "#475569" : "#94A3B8";
    ctx.fillRect(0, wy - 40, CANVAS_WIDTH, 10);
    ctx.fillStyle = retro ? "#0F172A" : "#64748B";
    for (let x = -off; x < CANVAS_WIDTH + step; x += step / 2) ctx.fillRect(x + 20, wy - 30, 4, 18);
    // Asientos
    ctx.fillStyle = retro ? "#14532D" : "#1D4ED8";
    for (let x = -off + 60; x < CANVAS_WIDTH + step; x += step / 2) {
      ctx.fillRect(x, 430, 70, 90);
      ctx.fillRect(x - 6, 480, 82, 18);
    }
    // Rótulo LED
    ctx.fillStyle = "#020617";
    ctx.fillRect(CANVAS_WIDTH / 2 - 170, 150, 340, 30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(CANVAS_WIDTH / 2 - 166, 150, 332, 30);
    ctx.clip();
    ctx.font = "900 17px 'Yu Gothic', 'Meiryo', monospace";
    ctx.fillStyle = retro ? "#4ADE80" : "#F59E0B";
    const msg = "新幹線09 · 東京 → 大阪 · 500 km/h · PRÓXIMA PARADA: TECHO DEL TREN · ";
    const tw = ctx.measureText(msg).width;
    const s = (t * 90) % tw;
    ctx.fillText(msg, CANVAS_WIDTH / 2 - 166 - s, 172);
    ctx.fillText(msg, CANVAS_WIDTH / 2 - 166 - s + tw, 172);
    ctx.restore();
  },

  /* Torre del Cartucho Infinito: fuste vertical con cartuchos apilados y glitches */
  tower(ctx, e, mode) {
    const camX = e.cameraX;
    const camY = e.cameraY;
    const t = e.elapsedTime;
    const boss = mode.boss && mode.boss.alive ? mode.boss.phase : 0;
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, boss === 3 ? "#2A0610" : "#0B0226");
    g.addColorStop(1, boss === 2 ? "#052E16" : "#2E1065");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Cartuchos gigantes apilados (parallax vertical)
    const step = 170;
    const off = ((camY * 0.35) % step + step) % step;
    for (let y = -step + off; y < CANVAS_HEIGHT + step; y += step) {
      const idx = Math.floor((y - off + camY * 0.35) / step);
      for (const side of [0, 1]) {
        const x = side ? CANVAS_WIDTH - 150 - ((camX * 0.1) % 40) : 40 - ((camX * 0.1) % 40);
        ctx.fillStyle = side ? "#1E1B4B" : "#312E81";
        ctx.fillRect(x, y, 110, step - 18);
        ctx.fillStyle = NEON_COLORS[Math.abs(idx + side) % NEON_COLORS.length];
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x + 12, y + 26, 86, 60);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#FACC15";
        for (let k = 0; k < 8; k++) ctx.fillRect(x + 12 + k * 11, y + step - 30, 6, 10);
      }
    }
    // Cuadros de glitch flotantes
    for (let i = 0; i < 16; i++) {
      const x = (i * 197 + t * (20 + i * 3)) % CANVAS_WIDTH;
      const y = ((i * 89 - camY * 0.2) % CANVAS_HEIGHT + CANVAS_HEIGHT) % CANVAS_HEIGHT;
      ctx.fillStyle = i % 2 ? "rgba(255, 43, 214, 0.18)" : "rgba(0, 240, 255, 0.18)";
      ctx.fillRect(x, y, 10 + (i % 4) * 8, 4 + (i % 3) * 4);
    }
  }
};
