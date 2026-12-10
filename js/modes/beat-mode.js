"use strict";
/* Sector 8: Fábrica de Ritmo */

/* ===================== NIVEL 8: FÁBRICA DE RITMO ===================== */
class BeatMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.bpm = (level.beat && level.beat.bpm) || 120;
    this.beatDur = 60 / this.bpm;
    this.fallbackTime = 0;
    this.pistons = (level.pistons || []).map((p) => ({ ...p, ext: 0 }));
    this.lasers = (level.beatLasers || []).map((l) => ({ ...l, on: false, warn: false }));
    this.combo = 0;
    this.overdrive = 0;
    this.flash = 0;
    this.barFlash = 0;
    this.lastBeatIdx = null;
    this.prevShoot = false;
    this.offMsgCd = 0;
    this.updateBeat(0);
    BEAT_STATE.active = true;
    BEAT_STATE.beatDur = this.beatDur;
  }

  getBeat() {
    const musical = this.engine.sound.getMusicBeat();
    if (musical !== null && this.engine.sound.currentMood === "beat") {
      // El audio manda: plataformas y enemigos obedecen al compás real
      return musical * (this.engine.sound.stepDuration * 4) / this.beatDur;
    }
    // Sin música: el reloj maestro sigue siendo AudioContext.currentTime si el audio está activo
    const at = this.engine.sound.audioTime();
    if (at !== null) {
      if (this.audioOrigin == null) this.audioOrigin = at - this.fallbackTime;
      return (at - this.audioOrigin) / this.beatDur;
    }
    return this.fallbackTime / this.beatDur;
  }

  updateBeat(dt) {
    this.fallbackTime += dt;
    const b = Math.max(0, this.getBeat());
    const bi = Math.floor(b);
    this.beat = b;
    this.beatIdx = bi;
    this.phase = b - bi;
    this.bar = Math.floor(bi / 4);
    this.beatInBar = bi % 4;
    if (this.lastBeatIdx !== bi) {
      this.lastBeatIdx = bi;
      this.flash = 1;
      if (this.beatInBar === 0) this.barFlash = 1;
    }
    this.flash = Math.max(0, this.flash - dt * 4);
    this.barFlash = Math.max(0, this.barFlash - dt * 2.5);

    BEAT_STATE.beat = b;
    BEAT_STATE.beatIdx = bi;
    BEAT_STATE.beatInBar = this.beatInBar;
    BEAT_STATE.phase = this.phase;

    // Plataformas: ROJAS en compases pares, AZULES en impares (cambio en cada bombo de inicio de compás)
    const redOn = this.bar % 2 === 0;
    const p = this.engine.player;
    for (const plat of this.engine.platforms) {
      if (plat.kind !== "beat") continue;
      const on = (plat.color === "red") === redOn;
      if (on && plat.active === false && rectsOverlap(p, plat)) continue; // no aparecer dentro de CosmoBot
      plat.active = on;
      plat.warn = this.beatInBar === 3 && this.phase > 0.25;
    }

    // Pistones: golpean en los tiempos 1 y 3
    for (const ps of this.pistons) {
      if (bi % 2 === 0) {
        const ph = this.phase;
        ps.ext = ph < 0.15 ? ph / 0.15 : ph < 0.45 ? 1 : Math.max(0, 1 - (ph - 0.45) / 0.45);
      } else {
        ps.ext = 0;
      }
    }

    // Láseres: activos en los tiempos 2 y 4 (contratiempo)
    for (const l of this.lasers) {
      l.on = bi % 2 === 1 && this.phase < 0.55;
      l.warn = bi % 2 === 0 && this.phase > 0.6;
    }
  }

  introUpdate(dt) {
    this.updateBeat(dt);
  }

  pistonHead(ps) {
    const travel = ps.bottomY - ps.topY - 34;
    return { x: ps.x, y: ps.topY + ps.ext * travel, w: ps.w, h: 34 };
  }

  getHazards() {
    const list = [];
    for (const ps of this.pistons) {
      if (ps.ext > 0.35) list.push(this.pistonHead(ps));
    }
    for (const l of this.lasers) {
      if (l.on) list.push(l);
    }
    return list;
  }

  getPlayerMods() {
    this.engine.player.trailBoost = this.overdrive > 0; // estela de 5 fotogramas en Overdrive
    return this.overdrive > 0 ? { maxSpeedMul: 1.35, accelMul: 1.3, jumpMul: 1.06 } : null;
  }

  judgeAction(onBeat) {
    const e = this.engine;
    const p = e.player;
    if (onBeat) {
      this.combo += 1;
      e.sound.playBeatJudge(true);
      e.style.add(e, 22); // acción en el compás = estilo
      if (this.combo >= 4) {
        if (this.overdrive <= 0) {
          e.addFloatText(p.x + p.w / 2, p.y - 34, "¡OVERDRIVE!", "#F0ABFC");
          e.fx.popup(p.x + p.w / 2, p.y - 56, "フィーバー!", { sub: "OVERDRIVE!", color: "#FF2BD6", size: 30, life: 0.5 });
          e.sound.playOverdrive();
          e.screenShake = Math.max(e.screenShake, 0.12);
          this.overdrive = 5.5;
        } else {
          this.overdrive = Math.min(8, this.overdrive + 0.7);
        }
      } else {
        e.addFloatText(p.x + p.w / 2, p.y - 18, `EN EL BEAT ×${this.combo}`, "#67E8F9");
      }
    } else {
      if (this.combo > 0 && this.offMsgCd <= 0) {
        e.addFloatText(p.x + p.w / 2, p.y - 18, "FUERA DE RITMO", "#94A3B8");
        this.offMsgCd = 0.8;
      }
      this.combo = 0;
      e.sound.playBeatJudge(false);
    }
  }

  onAbility() {
    const e = this.engine;
    if (e.player.startDash()) {
      e.sound.playDash();
      e.particles.emit(e.player.x + e.player.w / 2, e.player.y + e.player.h / 2, 10, {
        color: "#F0ABFC",
        speedMin: 60,
        speedMax: 160,
        gravity: 0
      });
    }
  }

  preUpdate(dt) {
    const e = this.engine;
    const input = e.input;
    if (this.offMsgCd > 0) this.offMsgCd -= dt;
    this.updateBeat(dt);

    // Juicio de ritmo: ±80 ms alrededor del golpe (especificación Beat-Sync)
    const offSec = Math.min(this.phase, 1 - this.phase) * this.beatDur;
    const onBeat = offSec <= 0.08;
    const shootPressed = input.shootHeld && !this.prevShoot;
    this.prevShoot = input.shootHeld;
    const acted = (input.jumpJustPressed && e.player.grounded) || shootPressed || input.abilityJustPressed;
    if (acted) this.judgeAction(onBeat);

    if (this.overdrive > 0) {
      this.overdrive -= dt;
      if (this.overdrive <= 0) this.combo = 0;
    }
  }

  postPlayerUpdate() {
    // Overdrive: proyectiles más grandes y con +1 de daño
    for (const shot of this.engine.projectiles) {
      if (shot._beatChecked) continue;
      shot._beatChecked = true;
      if (this.overdrive > 0) {
        shot.y -= shot.h * 0.5;
        shot.w *= 1.6;
        shot.h *= 2;
        shot.damage += 1;
        shot.color = "#F0ABFC";
      }
    }
  }

  drawBackground(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    const redOn = this.bar % 2 === 0;

    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "#12051F");
    g.addColorStop(1, "#2A0A3D");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Ecualizador gigante que late con el compás
    const barsOff = (camX * 0.15) % 46;
    for (let i = -1; i < CANVAS_WIDTH / 46 + 1; i++) {
      const x = i * 46 - barsOff;
      const idx = i + Math.floor(camX * 0.15 / 46);
      const h = 60 + Math.abs(Math.sin(idx * 1.7 + this.beatIdx * 0.9)) * 180 * (0.5 + this.flash * 0.5);
      const col = redOn ? "244, 63, 94" : "56, 189, 248";
      ctx.fillStyle = `rgba(${col}, ${0.12 + this.flash * 0.12})`;
      for (let y = CANVAS_HEIGHT - 60; y > CANVAS_HEIGHT - 60 - h; y -= 14) {
        ctx.fillRect(x, y, 38, 10);
      }
    }

    // Engranajes y cintas transportadoras de la fábrica (parallax)
    ctx.save();
    const gOff = camX * 0.3;
    for (let k = Math.floor(gOff / 300) - 1; k < Math.floor(gOff / 300) + 5; k++) {
      const gx = k * 300 - gOff + 120;
      const gy = 150 + (Math.abs(k) % 3) * 60;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate((k % 2 === 0 ? 1 : -1) * (this.beat * Math.PI / 4));
      ctx.fillStyle = "rgba(76, 29, 149, 0.55)";
      for (let tooth = 0; tooth < 8; tooth++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-9, -58, 18, 20);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(18, 5, 31, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Altavoces que bombean en cada golpe
    for (const side of [70, CANVAS_WIDTH - 70]) {
      const pump = 1 + this.flash * 0.12;
      ctx.save();
      ctx.translate(side, 300);
      ctx.scale(pump, pump);
      ctx.fillStyle = "rgba(30, 27, 46, 0.7)";
      drawRoundedRect(ctx, -46, -80, 92, 160, 12);
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 114, 182, ${0.3 + this.flash * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -30, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 40, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Destello de cambio de color en el bombo
    if (this.barFlash > 0) {
      ctx.fillStyle = redOn ? `rgba(244, 63, 94, ${this.barFlash * 0.16})` : `rgba(56, 189, 248, ${this.barFlash * 0.16})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    void t;
    return true;
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;

    // Plataformas de ritmo (rojas / azules)
    for (const plat of e.platforms) {
      if (plat.kind !== "beat") continue;
      const sx = plat.x - camX;
      if (sx + plat.w < -30 || sx > CANVAS_WIDTH + 30) continue;
      const isRed = plat.color === "red";
      const col = isRed ? "#F43F5E" : "#38BDF8";
      const dark = isRed ? "#881337" : "#0C4A6E";
      ctx.save();
      if (plat.active !== false) {
        const blink = plat.warn && Math.floor(e.elapsedTime * 16) % 2 === 0;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14 + this.flash * 10;
        drawRoundedRect(ctx, sx, plat.y, plat.w, plat.h, 6);
        ctx.fillStyle = blink ? "rgba(255, 255, 255, 0.5)" : dark;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = col;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = col;
        ctx.fillRect(sx + 6, plat.y + 4, plat.w - 12, 4);
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = k <= this.beatInBar ? col : "rgba(255, 255, 255, 0.15)";
          ctx.fillRect(sx + plat.w / 2 - 26 + k * 14, plat.y + 12, 10, 4);
        }
      } else {
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isRed ? "rgba(244, 63, 94, 0.45)" : "rgba(56, 189, 248, 0.45)";
        drawRoundedRect(ctx, sx, plat.y, plat.w, plat.h, 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pistones
    for (const ps of this.pistons) {
      const sx = ps.x - camX;
      if (sx + ps.w < -30 || sx > CANVAS_WIDTH + 30) continue;
      const head = this.pistonHead(ps);
      ctx.save();
      ctx.fillStyle = "#1E1B2E";
      ctx.fillRect(sx - 8, ps.topY - 30, ps.w + 16, 30);
      ctx.fillStyle = "#64748B";
      ctx.fillRect(sx + ps.w / 2 - 8, ps.topY, 16, head.y - ps.topY);
      const danger = ps.ext > 0.35;
      drawRoundedRect(ctx, sx, head.y, ps.w, head.h, 6);
      ctx.fillStyle = danger ? "#BE123C" : "#475569";
      ctx.shadowColor = danger ? "#F43F5E" : "transparent";
      ctx.shadowBlur = danger ? 16 : 0;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#F472B6";
      ctx.stroke();
      ctx.fillStyle = "#FACC15";
      for (let k = 0; k < 4; k++) ctx.fillRect(sx + 6 + k * 15, head.y + head.h - 7, 9, 4);
      // Aviso en el suelo del próximo golpe
      if (this.beatIdx % 2 === 1 && this.phase > 0.5) {
        ctx.fillStyle = `rgba(244, 63, 94, ${(this.phase - 0.5) * 0.8})`;
        ctx.fillRect(sx, ps.bottomY - 4, ps.w, 4);
      }
      ctx.restore();
    }

    // Láseres de contratiempo
    for (const l of this.lasers) {
      const sx = l.x - camX;
      if (sx < -30 || sx > CANVAS_WIDTH + 30) continue;
      ctx.save();
      const cx = sx + l.w / 2;
      ctx.fillStyle = PALETTE.slateBlue;
      ctx.fillRect(cx - 10, l.y - 8, 20, 8);
      if (l.on) {
        ctx.shadowColor = "#E879F9";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "rgba(232, 121, 249, 0.85)";
        ctx.fillRect(sx + 2, l.y, l.w - 4, l.h);
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(cx - 1.5, l.y, 3, l.h);
      } else if (l.warn) {
        ctx.strokeStyle = "rgba(232, 121, 249, 0.6)";
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, l.y);
        ctx.lineTo(cx, l.y + l.h);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawWorldTop(ctx) {
    if (this.overdrive <= 0) return;
    const e = this.engine;
    const p = e.player;
    const cx = p.x + p.w / 2 - e.cameraX;
    const cy = p.y + p.h / 2;
    ctx.save();
    ctx.globalAlpha = 0.5 + this.flash * 0.4;
    ctx.strokeStyle = "#F0ABFC";
    ctx.shadowColor = "#E879F9";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 28 + this.flash * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#67E8F9";
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + this.flash * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawHUD(ctx) {
    const redOn = this.bar % 2 === 0;
    const w = 330;
    const x = (CANVAS_WIDTH - w) / 2;
    const y = 70;
    drawModePanel(ctx, x, y, w, 46, this.overdrive > 0 ? "#F0ABFC" : "rgba(244, 114, 182, 0.5)");
    ctx.save();
    ctx.font = "800 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = redOn ? "#FDA4AF" : "#7DD3FC";
    ctx.fillText(redOn ? "ACTIVAS: ROJAS" : "ACTIVAS: AZULES", x + 12, y + 15);
    ctx.textAlign = "right";
    ctx.fillStyle = this.overdrive > 0 ? "#F0ABFC" : "#CBD5E1";
    ctx.fillText(this.overdrive > 0 ? `OVERDRIVE ${this.overdrive.toFixed(1)}s` : `COMBO ${this.combo}/4`, x + w - 12, y + 15);
    ctx.textAlign = "left";
    // 4 tiempos del compás con cursor
    for (let k = 0; k < 4; k++) {
      const bx = x + 14 + k * 77;
      const active = k === this.beatInBar;
      drawRoundedRect(ctx, bx, y + 22, 68, 16, 5);
      ctx.fillStyle = active
        ? (k === 0 ? (redOn ? "#F43F5E" : "#38BDF8") : "#F472B6")
        : "rgba(51, 65, 85, 0.9)";
      ctx.globalAlpha = active ? 0.55 + this.flash * 0.45 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.white;
      ctx.font = "800 10px 'Segoe UI', sans-serif";
      ctx.fillText(k === 0 ? "1 · CAMBIO" : String(k + 1), bx + 8, y + 34);
    }
    const cursorX = x + 14 + (this.beatInBar + this.phase) * 77;
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(cursorX - 1, y + 20, 2, 20);
    ctx.restore();
  }
}

